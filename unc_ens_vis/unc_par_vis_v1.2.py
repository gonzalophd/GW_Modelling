#!/usr/bin/env python
# -*- coding: utf-8 -*-
"""
Interactive dashboard: pilot-point map + ensemble histograms + temporal bands.

IMPORTANT:
- The CSV and TPL files are ONLY used at generation time.
- All required data (markers, stats, histograms, temporal bands) is embedded
  into the resulting HTML as JSON constants.
- Once the HTML is generated, it is fully standalone and does NOT need the CSVs
  or TPLs to be in the same folder as the .html.

Layout:
- Map on the left (Leaflet + OSM tiles)
- Distribution panel on the right:
    * Non-temporal parameters: ensemble histogram (linear/log)
    * Temporal parameters (optional): 5–95 % band + median time series
      with switchable linear/log Y axis

Files in the SAME folder as this script (only needed when generating):
- ens_ies_v12.csv              (required; change name below if needed)
- ens_ies_v13.csv              (optional, comparison ensemble)
- temporal_parameters.csv      (optional; columns: Name, model_time, Zone)
- One or more *.tpl with format:
      idx   X   Y   zone   #  ...  #  name
  where X, Y are EPSG:32719 (UTM 19S).
"""

import os
import glob
import json
from typing import Dict, Set, Optional, Tuple
import uuid

import numpy as np
import pandas as pd
from pyproj import Transformer


# ---------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------
def script_dir() -> str:
    """Return the directory where this script lives."""
    try:
        base = os.path.dirname(os.path.abspath(__file__))
        if base:
            return base
    except NameError:
        pass
    return os.getcwd()


def convert_to_json_serializable(obj):
    """Convert numpy/pandas types to Python native types for JSON serialization."""
    import numpy as np
    import pandas as pd

    if isinstance(obj, (np.integer, np.int64, np.int32)):
        return int(obj)
    elif isinstance(obj, (np.floating, np.float64, np.float32)):
        return float(obj)
    elif isinstance(obj, np.ndarray):
        return obj.tolist()
    elif isinstance(obj, pd.Series):
        return obj.tolist()
    elif isinstance(obj, dict):
        return {k: convert_to_json_serializable(v) for k, v in obj.items()}
    elif isinstance(obj, (list, tuple)):
        return [convert_to_json_serializable(item) for item in obj]
    else:
        return obj


def base_param_name(name: str) -> str:
    """
    Return a "base name" for grouping temporal parameters.
    Example: ct1_2038 -> ct1  (everything before the last underscore).
    """
    if "_" in name:
        return name.rsplit("_", 1)[0]
    return name


def parse_tpl_files_fast(folder: str, epsg_code: int = 32719) -> Tuple[pd.DataFrame, Set[str]]:
    """
    Fast TPL parsing with coordinate transformation.
    Returns (tpl_df, required_param_names).
    """
    tpl_files = sorted(glob.glob(os.path.join(folder, "*.tpl")))

    if not tpl_files:
        raise FileNotFoundError(f"No .tpl files found in {folder}")

    all_records = []
    transformer = Transformer.from_crs(f"EPSG:{epsg_code}", "EPSG:4326", always_xy=True)

    for tpl_path in tpl_files:
        tpl_base = os.path.basename(tpl_path)

        with open(tpl_path, "r", encoding="utf-8") as f:
            lines = f.readlines()

        for line in lines:
            line = line.strip()
            if not line or line.lower().startswith("ptf"):
                continue

            parts = line.split()
            if len(parts) < 5:
                continue

            try:
                x_utm = float(parts[1])
                y_utm = float(parts[2])
                zone = int(float(parts[3]))
                param_name = parts[-1]

                # Convert UTM to lat/lon
                lon, lat = transformer.transform(x_utm, y_utm)

                all_records.append({
                    "tpl": tpl_base,
                    "name": param_name,
                    "lon": lon,
                    "lat": lat,
                    "x_utm": x_utm,
                    "y_utm": y_utm,
                    "zone": zone,
                    "zone_str": str(zone),
                })
            except (ValueError, IndexError):
                continue

    if not all_records:
        raise RuntimeError("No valid rows found in .tpl files")

    tpl_df = pd.DataFrame(all_records)
    required_params = set(tpl_df["name"].unique())

    return tpl_df, required_params


def read_ensemble_csv_optimized(csv_path: str, required_params: Set[str]) -> Tuple[pd.DataFrame, Dict[str, str]]:
    """
    Read only the necessary columns from the CSV into a DataFrame.

    Returned:
    - ens_df: realizations x parameters (only parameters that appear in TPLs)
    - param_mapping: dict TPL_param_name -> CSV_column_name
    """
    if not os.path.exists(csv_path):
        raise FileNotFoundError(f"CSV not found: {csv_path}")

    header_df = pd.read_csv(csv_path, nrows=0)
    available_cols = set(header_df.columns)

    # Case-insensitive matching
    lower_to_actual = {c.lower(): c for c in available_cols}
    cols_to_read = []
    param_mapping = {}

    for param in required_params:
        csv_col = lower_to_actual.get(param.lower())
        if csv_col:
            cols_to_read.append(csv_col)
            param_mapping[param] = csv_col

    if not cols_to_read:
        raise RuntimeError("No overlapping parameters between TPL and CSV")

    print(f"  Reading {len(cols_to_read)} of {len(available_cols)} columns...")

    df = pd.read_csv(
        csv_path,
        usecols=cols_to_read,
        engine='c',
        low_memory=False
    )

    df = df.dropna(how='all')

    return df, param_mapping


def compute_histogram_data(
    values: np.ndarray,
    bins_override: Optional[np.ndarray] = None,
    log_bins_override: Optional[np.ndarray] = None
) -> dict:
    """
    Compute histogram data for an array of values.

    - If bins_override is not None: use those bins for the linear histogram.
    - If log_bins_override is not None: use those bins (in log10 space) for the log histogram.
      This ensures comparison ensemble histograms share identical binning.
    """
    if len(values) == 0:
        return {"error": "Sin datos"}

    # Downsample if too many realizations, just for speed/size
    if len(values) > 2000:
        values = np.random.choice(values, 2000, replace=False)

    stats = {
        "mean": float(np.mean(values)),
        "median": float(np.median(values)),
        "std": float(np.std(values)),
        "min": float(np.min(values)),
        "max": float(np.max(values)),
        "count": int(len(values))
    }

    # Linear histogram
    if bins_override is not None:
        bins_linear = np.asarray(bins_override)
        hist_linear, _ = np.histogram(values, bins=bins_linear)
    else:
        hist_linear, bins_linear = np.histogram(values, bins=30)
        bins_linear = np.asarray(bins_linear)

    # Log histogram
    positive_values = values[values > 0]
    log_data = None

    if len(positive_values) > 10:
        log_values = np.log10(positive_values)
        if log_bins_override is not None:
            bins_log = np.asarray(log_bins_override)
            hist_log, _ = np.histogram(log_values, bins=bins_log)
        else:
            hist_log, bins_log = np.histogram(log_values, bins=30)
            bins_log = np.asarray(bins_log)

        log_data = {
            "counts": hist_log.tolist(),
            "bins_log": bins_log.tolist()
        }

    return {
        "stats": stats,
        "linear": {
            "counts": hist_linear.tolist(),
            "bins": bins_linear.tolist()
        },
        "log": log_data
    }


def create_dashboard_html(tpl_df: pd.DataFrame,
                          ens_df: pd.DataFrame,
                          param_mapping: Dict[str, str],
                          ens_df_compare: Optional[pd.DataFrame] = None,
                          temp_params_df: Optional[pd.DataFrame] = None) -> str:
    """
    Build the COMPLETE standalone HTML dashboard.

    - Non-temporal parameter:
        -> histogram (linear/log) of the ensemble, stats precomputed in Python.
    - Temporal parameter:
        -> 5–95 % band + median in time series (principal and comparison, if any),
           with linear/log Y axis selected in the UI.

    All numeric data is embedded as JSON constants. No CSVs are read in the browser.
    """
    center_lat = tpl_df["lat"].mean()
    center_lon = tpl_df["lon"].mean()

    # TPL files and zones
    tpl_files = sorted(tpl_df["tpl"].unique())
    zones = sorted([int(z) for z in tpl_df["zone"].unique()])

    # Map TPL -> available zones
    tpl_zone_map: Dict[str, list] = {}
    for tpl in tpl_files:
        subset = tpl_df[tpl_df["tpl"] == tpl]
        tpl_zone_map[tpl] = sorted(int(z) for z in subset["zone"].unique())

    # Color palette per TPL
    colors = [
        "#264653", "#2a9d8f", "#e9c46a", "#f4a261", "#e76f51",
        "#6c5ce7", "#0984e3", "#00b894", "#fdcb6e", "#d63031",
        "#636e72", "#1e88e5"
    ]
    tpl_colors = {tpl: colors[i % len(colors)] for i, tpl in enumerate(tpl_files)}

    has_comparison = ens_df_compare is not None

    # --- Temporal metadata: use Zone from temporal_parameters.csv
    temp_meta = {}  # param_name -> (time_val, zone_temp)
    base_zone_to_entries = {}  # (base_name, zone_temp) -> list of (name, time_val)

    if temp_params_df is not None and not temp_params_df.empty:
        temp_params_df = temp_params_df.copy()
        temp_params_df["Name"] = temp_params_df["Name"].astype(str)
        temp_params_df["model_time_num"] = pd.to_numeric(
            temp_params_df["model_time"], errors="coerce"
        )
        temp_params_df = temp_params_df.dropna(subset=["model_time_num"])

        for _, row in temp_params_df.iterrows():
            n = row["Name"]
            t_val = float(row["model_time_num"])
            ztemp = int(row["Zone"])
            temp_meta[n] = (t_val, ztemp)

            b = base_param_name(n)
            key_bz = (b, ztemp)
            base_zone_to_entries.setdefault(key_bz, []).append((n, t_val))

    markers_by_tpl_zone = {}

    for _, row in tpl_df.iterrows():
        tpl_name = row["tpl"]
        zone = row["zone"]
        key = f"{tpl_name}_{zone}"

        if key not in markers_by_tpl_zone:
            markers_by_tpl_zone[key] = []

        param_name = str(row["name"])
        csv_col = param_mapping.get(param_name, param_name)

        # --- Histogram (base case) ---
        hist_data = {"error": "Sin datos"}

        if csv_col in ens_df.columns:
            values = ens_df[csv_col].dropna().values
            if len(values) > 0:
                # Si hay ensemble de comparación, usar rango conjunto para bins
                if has_comparison and (ens_df_compare is not None) and (csv_col in ens_df_compare.columns):
                    values_compare = ens_df_compare[csv_col].dropna().values
                    if len(values_compare) > 0:
                        # Rango conjunto lineal
                        data_all = np.concatenate([values, values_compare])
                        vmin = float(np.min(data_all))
                        vmax = float(np.max(data_all))
                        if vmin == vmax:
                            eps = 0.5 * (abs(vmin) if vmin != 0 else 1.0)
                            vmin -= eps
                            vmax += eps
                        bins_linear = np.linspace(vmin, vmax, 31)

                        # Rango conjunto log (solo valores positivos)
                        positive_all = data_all[data_all > 0]
                        log_bins = None
                        if positive_all.size > 10:
                            log_min = float(np.log10(np.min(positive_all)))
                            log_max = float(np.log10(np.max(positive_all)))
                            if log_min == log_max:
                                log_eps = 0.5
                                log_min -= log_eps
                                log_max += log_eps
                            log_bins = np.linspace(log_min, log_max, 31)

                        hist_main = compute_histogram_data(
                            values,
                            bins_override=bins_linear,
                            log_bins_override=log_bins
                        )
                        hist_compare = compute_histogram_data(
                            values_compare,
                            bins_override=bins_linear,
                            log_bins_override=log_bins
                        )
                        hist_main["compare"] = hist_compare
                        hist_data = hist_main
                    else:
                        # Sin datos válidos en comparación
                        hist_data = compute_histogram_data(values)
                else:
                    # Solo ensemble principal
                    hist_data = compute_histogram_data(values)

        # --- Temporal series (if applicable) ---
        time_series_data = None
        if temp_meta and (param_name in temp_meta):
            t0, ztemp = temp_meta[param_name]
            base = base_param_name(param_name)
            key_bz = (base, ztemp)

            group_entries = base_zone_to_entries.get(key_bz, [(param_name, t0)])
            group_entries = sorted(group_entries, key=lambda x: x[1])

            # Principal ensemble
            times = []
            cols = []
            # Comparison ensemble
            times_comp = []
            cols_comp = []

            for name_i, t_i in group_entries:
                csv_col_i = param_mapping.get(name_i, name_i)
                if csv_col_i in ens_df.columns:
                    times.append(float(t_i))
                    cols.append(csv_col_i)
                if has_comparison and (ens_df_compare is not None) and (csv_col_i in ens_df_compare.columns):
                    times_comp.append(float(t_i))
                    cols_comp.append(csv_col_i)

            if len(cols) >= 2:
                values_matrix = ens_df[cols].to_numpy()
                p05 = np.nanpercentile(values_matrix, 5, axis=0)
                p50 = np.nanpercentile(values_matrix, 50, axis=0)
                p95 = np.nanpercentile(values_matrix, 95, axis=0)

                time_series_data = {
                    "times": times,
                    "p05": p05.tolist(),
                    "median": p50.tolist(),
                    "p95": p95.tolist(),
                    "count": int(values_matrix.shape[0])
                }

                # Comparison band
                if has_comparison and ens_df_compare is not None and len(cols_comp) >= 2:
                    values_matrix_c = ens_df_compare[cols_comp].to_numpy()
                    p05_c = np.nanpercentile(values_matrix_c, 5, axis=0)
                    p50_c = np.nanpercentile(values_matrix_c, 50, axis=0)
                    p95_c = np.nanpercentile(values_matrix_c, 95, axis=0)

                    time_series_data["compare"] = {
                        "times": times_comp,
                        "p05": p05_c.tolist(),
                        "median": p50_c.tolist(),
                        "p95": p95_c.tolist(),
                        "count": int(values_matrix_c.shape[0])
                    }

        marker_data = {
            "id": str(uuid.uuid4()),
            "name": param_name,
            "tpl": str(tpl_name),
            "zone": int(zone),
            "lat": float(row["lat"]),
            "lon": float(row["lon"]),
            "x_utm": float(row["x_utm"]),
            "y_utm": float(row["y_utm"]),
            "color": str(tpl_colors[tpl_name]),
            "data": hist_data,
            "time_series": time_series_data
        }

        markers_by_tpl_zone[key].append(marker_data)

    # Convert everything to JSON-serializable primitives
    markers_json = convert_to_json_serializable(markers_by_tpl_zone)
    tpl_files_json = convert_to_json_serializable(tpl_files)
    zones_json = convert_to_json_serializable(zones)
    tpl_colors_json = convert_to_json_serializable(tpl_colors)
    tpl_zone_map_json = convert_to_json_serializable(tpl_zone_map)

    # Build HTML (fully standalone)
    html = f"""<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Panel de parámetros piloto</title>
    <!-- Data below is fully embedded. No CSVs are loaded by the browser. -->
    <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"/>
    <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
    <script src="https://cdn.plot.ly/plotly-2.27.0.min.js"></script>
    <style>
        * {{
            margin: 0;
            padding: 0;
            box-sizing: border-box;
        }}
        
        body {{
            font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
            overflow: hidden;
            background: #f0f2f5;
            color: #333;
        }}
        
        #container {{
            display: flex;
            height: 100vh;
            width: 100vw;
        }}
        
        #map-panel {{
            flex: 0 0 58%;
            position: relative;
            border-right: 1px solid #d0d4da;
            background: #e9edf3;
        }}
        
        #map {{
            width: 100%;
            height: 100%;
        }}
        
        #controls {{
            position: absolute;
            top: 14px;
            left: 14px;
            z-index: 1000;
            background: rgba(255,255,255,0.96);
            padding: 16px 18px;
            border-radius: 10px;
            box-shadow: 0 8px 18px rgba(15,23,42,0.18);
            max-width: 320px;
            border: 1px solid #e0e4ea;
            backdrop-filter: blur(4px);
        }}
        
        #controls h3 {{
            margin: 0 0 10px 0;
            font-size: 15px;
            font-weight: 600;
            color: #1f2933;
            letter-spacing: 0.02em;
        }}
        
        #controls label {{
            display: block;
            margin: 10px 0 5px 0;
            font-size: 13px;
            font-weight: 600;
            color: #4a5568;
        }}
        
        .checkbox-group {{
            max-height: 150px;
            overflow-y: auto;
            border: 1px solid #e2e8f0;
            border-radius: 6px;
            padding: 8px;
            background: #f9fafb;
        }}
        
        .checkbox-item {{
            display: flex;
            align-items: center;
            margin: 3px 0;
        }}
        
        .checkbox-item input {{
            margin-right: 6px;
        }}
        
        .checkbox-item label {{
            margin: 0;
            font-weight: normal;
            cursor: pointer;
            font-size: 12px;
            color: #2d3748;
        }}
        
        .color-indicator {{
            display: inline-block;
            width: 11px;
            height: 11px;
            border-radius: 50%;
            margin-right: 5px;
            border: 1px solid rgba(15,23,42,0.6);
        }}
        
        #histogram-panel {{
            flex: 0 0 42%;
            overflow-y: auto;
            background: radial-gradient(circle at top left, #ffffff 0, #f4f6fa 60%, #edf0f7 100%);
            padding: 18px 22px;
            display: flex;
            flex-direction: column;
            gap: 14px;
        }}
        
        .info-box {{
            background: white;
            padding: 14px 16px;
            border-radius: 10px;
            box-shadow: 0 6px 14px rgba(15,23,42,0.12);
            border: 1px solid #e0e4ea;
        }}
        
        .info-box h3 {{
            margin: 0 0 10px 0;
            color: #111827;
            font-size: 18px;
            font-weight: 600;
        }}
        
        .info-subtitle {{
            font-size: 11px;
            color: #6b7280;
            margin-bottom: 8px;
        }}
        
        .stats-grid {{
            display: grid;
            grid-template-columns: repeat(3, minmax(0, 1fr));
            gap: 6px 14px;
            margin-top: 6px;
        }}
        
        .stat-item {{
            font-size: 11px;
            color: #4b5563;
        }}
        
        .stat-label {{
            display: block;
            text-transform: uppercase;
            letter-spacing: 0.08em;
            font-size: 10px;
            color: #9ca3af;
        }}
        
        .stat-value {{
            font-weight: 600;
            color: #111827;
        }}
        
        #plot-container {{
            background: white;
            padding: 12px;
            border-radius: 10px;
            box-shadow: 0 6px 14px rgba(15,23,42,0.12);
            min-height: 360px;
            border: 1px solid #e0e4ea;
        }}
        
        .placeholder {{
            text-align: center;
            color: #9ca3af;
            padding: 40px 20px 22px 20px;
            font-size: 14px;
        }}
        
        h2 {{
            margin-bottom: 4px;
            color: #111827;
            font-size: 19px;
            font-weight: 600;
        }}
        
        .panel-subtitle {{
            font-size: 12px;
            color: #6b7280;
            margin-bottom: 6px;
        }}
        
        .select-all {{
            margin: 4px 4px 6px 0;
            padding: 4px 9px;
            font-size: 11px;
            background: #e5e7eb;
            border: none;
            border-radius: 4px;
            cursor: pointer;
            color: #374151;
            transition: background 0.15s;
        }}
        
        .select-all:hover {{
            background: #d1d5db;
        }}
        
        #scale-toggle-container {{
            min-height: 40px;
            margin-top: 4px;
        }}
        
        .scale-controls-row {{
            display: flex;
            flex-wrap: wrap;
            justify-content: space-between;
            gap: 8px;
            align-items: center;
        }}
        
        .scale-toggle, .bin-toggle {{
            display: flex;
            flex-wrap: wrap;
            gap: 6px;
        }}
        
        .scale-toggle button,
        .bin-toggle button {{
            padding: 6px 12px;
            border: 1.5px solid #2563eb;
            background: white;
            color: #2563eb;
            border-radius: 999px;
            cursor: pointer;
            font-size: 12px;
            font-weight: 500;
            transition: all 0.18s;
        }}
        
        .scale-toggle button.active,
        .bin-toggle button.active {{
            background: #2563eb;
            color: white;
            box-shadow: 0 6px 12px rgba(37,99,235,0.35);
        }}
        
        .scale-toggle button:hover,
        .bin-toggle button:hover {{
            background: #1d4ed8;
            border-color: #1d4ed8;
            color: white;
        }}
        
        .legend-note {{
            font-size: 11px;
            color: #6b7280;
            margin-top: 4px;
        }}
    </style>
</head>
<body>
    <div id="container">
        <div id="map-panel">
            <div id="controls">
                <h3>Filtros del panel</h3>
                
                <label>Archivos TPL:</label>
                <button class="select-all" onclick="toggleAllTPL(true)">Seleccionar todo</button>
                <button class="select-all" onclick="toggleAllTPL(false)">Deseleccionar todo</button>
                <div class="checkbox-group" id="tpl-checkboxes"></div>
                
                <label style="margin-top: 12px;">Zonas:</label>
                <button class="select-all" onclick="toggleAllZones(true)">Seleccionar todo</button>
                <button class="select-all" onclick="toggleAllZones(false)">Deseleccionar todo</button>
                <div class="checkbox-group" id="zone-checkboxes"></div>
            </div>
            <div id="map"></div>
        </div>
        
        <div id="histogram-panel">
            <div>
                <h2>Distribución del ensamble</h2>
                <div class="panel-subtitle">
                    Histogramas o bandas temporales por parámetro piloto.
                </div>
            </div>
            <div id="info-container">
                <div class="placeholder">
                    👈 Haz clic sobre un parámetro en el mapa para visualizar su distribución.
                </div>
            </div>
            <div id="scale-toggle-container"></div>
            <div id="plot-container"></div>
        </div>
    </div>
    
    <script>
        // ---- Embedded data from Python (no CSVs are loaded by the browser) ----
        const markersData = {json.dumps(markers_json, ensure_ascii=False)};
        const tplFiles = {json.dumps(tpl_files_json, ensure_ascii=False)};
        const zones = {json.dumps(zones_json, ensure_ascii=False)};
        const tplColors = {json.dumps(tpl_colors_json, ensure_ascii=False)};
        const tplZones = {json.dumps(tpl_zone_map_json, ensure_ascii=False)};
        const hasComparison = {json.dumps(has_comparison).lower()};
        
        // Current state
        let currentMarker = null;
        let currentScale = 'linear';   // 'linear' or 'log'
        let currentMode = 'hist';      // 'hist' or 'ts'
        let currentBinFactor = 1;      // 1: fino, 2: medio, 4: grueso
        
        const ALL_ZONES = zones.slice(); // copy
        
        // Map
        const map = L.map('map').setView([{center_lat}, {center_lon}], 10);
        
        L.tileLayer('https://{{s}}.tile.openstreetmap.org/{{z}}/{{x}}/{{y}}.png', {{
            attribution: '© OpenStreetMap colaboradores'
        }}).addTo(map);
        
        let markerLayers = [];
        
        // TPL checkboxes
        const tplCheckboxContainer = document.getElementById('tpl-checkboxes');
        tplFiles.forEach(tpl => {{
            const div = document.createElement('div');
            div.className = 'checkbox-item';
            
            const checkbox = document.createElement('input');
            checkbox.type = 'checkbox';
            checkbox.id = 'tpl-' + tpl;
            checkbox.checked = true;
            checkbox.onchange = handleTplChange;
            
            const label = document.createElement('label');
            label.htmlFor = 'tpl-' + tpl;
            
            const colorSpan = document.createElement('span');
            colorSpan.className = 'color-indicator';
            colorSpan.style.backgroundColor = tplColors[tpl];
            
            label.appendChild(colorSpan);
            label.appendChild(document.createTextNode(tpl));
            
            div.appendChild(checkbox);
            div.appendChild(label);
            tplCheckboxContainer.appendChild(div);
        }});
        
        // Zone checkboxes container
        const zoneCheckboxContainer = document.getElementById('zone-checkboxes');
        
        // --- Helpers for TPL/Zones ---
        function getSelectedTPLs() {{
            return tplFiles.filter(tpl => {{
                const cb = document.getElementById('tpl-' + tpl);
                return cb && cb.checked;
            }});
        }}
        
        function recomputeAllowedZones() {{
            const selectedTPLs = getSelectedTPLs();
            
            if (selectedTPLs.length === 0) {{
                // No TPL selected -> all zones
                return ALL_ZONES.slice();
            }} else if (selectedTPLs.length === 1) {{
                // One TPL -> zones of that TPL
                const tpl = selectedTPLs[0];
                const zlist = tplZones[tpl] || [];
                return zlist.slice();
            }} else {{
                // Several TPLs -> union of their zones
                const zset = new Set();
                selectedTPLs.forEach(tpl => {{
                    (tplZones[tpl] || []).forEach(z => zset.add(z));
                }});
                return Array.from(zset).sort((a, b) => a - b);
            }}
        }}
        
        function updateZoneCheckboxes() {{
            // Save previous selection
            const prevSelected = new Set(
                Array.from(zoneCheckboxContainer.querySelectorAll('input[type=checkbox]:checked'))
                     .map(cb => cb.id.replace('zone-', ''))
            );
            
            const allowedZones = recomputeAllowedZones();
            
            // Clear
            zoneCheckboxContainer.innerHTML = '';
            
            allowedZones.forEach(zone => {{
                const div = document.createElement('div');
                div.className = 'checkbox-item';
                
                const checkbox = document.createElement('input');
                checkbox.type = 'checkbox';
                checkbox.id = 'zone-' + zone;
                // If no previous selection or if zone was selected, keep it checked
                checkbox.checked = (prevSelected.size === 0) || prevSelected.has(String(zone));
                checkbox.onchange = updateMarkers;
                
                const label = document.createElement('label');
                label.htmlFor = 'zone-' + zone;
                label.textContent = 'Zona ' + zone;
                
                div.appendChild(checkbox);
                div.appendChild(label);
                zoneCheckboxContainer.appendChild(div);
            }});
        }}
        
        // Initialize zones for all TPLs selected
        updateZoneCheckboxes();
        
        function toggleAllTPL(checked) {{
            tplFiles.forEach(tpl => {{
                const cb = document.getElementById('tpl-' + tpl);
                if (cb) cb.checked = checked;
            }});
            updateZoneCheckboxes();
            updateMarkers();
        }}
        
        function toggleAllZones(checked) {{
            Array.from(zoneCheckboxContainer.querySelectorAll('input[type=checkbox]')).forEach(cb => {{
                cb.checked = checked;
            }});
            updateMarkers();
        }}
        
        function handleTplChange() {{
            updateZoneCheckboxes();
            updateMarkers();
        }}
        
        function updateMarkers() {{
            markerLayers.forEach(layer => {{
                map.removeLayer(layer);
            }});
            markerLayers = [];
            
            const selectedTPLs = getSelectedTPLs();
            
            const selectedZones = Array.from(
                zoneCheckboxContainer.querySelectorAll('input[type=checkbox]:checked')
            ).map(cb => parseInt(cb.id.replace('zone-', ''), 10));
            
            selectedTPLs.forEach(tpl => {{
                selectedZones.forEach(zone => {{
                    const key = tpl + '_' + zone;
                    const markers = markersData[key];
                    if (!markers || markers.length === 0) return;
                    
                    markers.forEach(marker => {{
                        const circleMarker = L.circleMarker([marker.lat, marker.lon], {{
                            radius: 6,
                            color: '#111827',
                            fillColor: marker.color,
                            fillOpacity: 0.75,
                            weight: 1.3
                        }});
                        
                        circleMarker.bindTooltip(marker.name);
                        circleMarker.on('click', () => renderDistribution(marker));
                        
                        map.addLayer(circleMarker);
                        markerLayers.push(circleMarker);
                    }});
                }});
            }});
        }}
        
        function renderDistribution(marker) {{
            currentMarker = marker;
            const data = marker.data;
            const ts = marker.time_series || null;
            const infoContainer = document.getElementById('info-container');
            const scaleToggleContainer = document.getElementById('scale-toggle-container');
            
            if (data.error && !ts) {{
                infoContainer.innerHTML = '<div class="info-box"><p><strong>Error:</strong> ' + data.error + '</p></div>';
                scaleToggleContainer.innerHTML = '';
                document.getElementById('plot-container').innerHTML = '';
                return;
            }}
            
            const s = data.stats || null;
            const statsHtml = s ? `
                <div class="stats-grid">
                    <div class="stat-item">
                        <span class="stat-label">Media</span>
                        <span class="stat-value">${{s.mean.toFixed(3)}}</span>
                    </div>
                    <div class="stat-item">
                        <span class="stat-label">Mediana</span>
                        <span class="stat-value">${{s.median.toFixed(3)}}</span>
                    </div>
                    <div class="stat-item">
                        <span class="stat-label">Desv. estándar</span>
                        <span class="stat-value">${{s.std.toFixed(3)}}</span>
                    </div>
                    <div class="stat-item">
                        <span class="stat-label">Mínimo</span>
                        <span class="stat-value">${{s.min.toFixed(3)}}</span>
                    </div>
                    <div class="stat-item">
                        <span class="stat-label">Máximo</span>
                        <span class="stat-value">${{s.max.toFixed(3)}}</span>
                    </div>
                    <div class="stat-item">
                        <span class="stat-label">N° realizaciones</span>
                        <span class="stat-value">${{s.count}}</span>
                    </div>
                </div>
            ` : '';
            
            const esTemporal = ts && ts.times && ts.times.length > 1;
            
            infoContainer.innerHTML = `
                <div class="info-box">
                    <h3>${{marker.name}}</h3>
                    <div class="info-subtitle">
                        Archivo TPL: <strong>${{marker.tpl}}</strong> &nbsp;·&nbsp; Zona: <strong>${{marker.zone}}</strong>${{ esTemporal ? ' &nbsp;·&nbsp; <span style="color:#2563eb;">Parámetro temporal</span>' : '' }}
                    </div>
                    ${{statsHtml}}
                </div>
            `;
            
            // Controles de escala + ancho de bin
            scaleToggleContainer.innerHTML = `
                <div class="scale-controls-row">
                    <div class="scale-toggle">
                        <button id="btn-linear" class="${{currentScale === 'linear' ? 'active' : ''}}" onclick="switchScale('linear')">Escala lineal</button>
                        <button id="btn-log" class="${{currentScale === 'log' ? 'active' : ''}}" onclick="switchScale('log')">Escala logarítmica</button>
                    </div>
                    <div class="bin-toggle">
                        <button id="bin-fine" class="${{currentBinFactor === 1 ? 'active' : ''}}" onclick="setBinFactor(1)">Bins finos</button>
                        <button id="bin-medium" class="${{currentBinFactor === 2 ? 'active' : ''}}" onclick="setBinFactor(2)">Bins medios</button>
                        <button id="bin-coarse" class="${{currentBinFactor === 4 ? 'active' : ''}}" onclick="setBinFactor(4)">Bins gruesos</button>
                    </div>
                </div>
            `;
            
            currentMode = esTemporal ? 'ts' : 'hist';
            updatePlot();
        }}
        
        function switchScale(scale) {{
            currentScale = scale;
            const btnLinear = document.getElementById('btn-linear');
            const btnLog = document.getElementById('btn-log');
            if (btnLinear) btnLinear.classList.toggle('active', scale === 'linear');
            if (btnLog) btnLog.classList.toggle('active', scale === 'log');
            updatePlot();
        }}
        
        function setBinFactor(f) {{
            currentBinFactor = f;
            const btnFine = document.getElementById('bin-fine');
            const btnMedium = document.getElementById('bin-medium');
            const btnCoarse = document.getElementById('bin-coarse');
            if (btnFine) btnFine.classList.toggle('active', f === 1);
            if (btnMedium) btnMedium.classList.toggle('active', f === 2);
            if (btnCoarse) btnCoarse.classList.toggle('active', f === 4);
            updatePlot();
        }}
        
        // Agrega bins agrupados (para cambiar ancho sin tener los datos originales)
        function aggregateHistogram(counts, bins, factor) {{
            if (!counts || !bins || counts.length === 0 || bins.length === 0) {{
                return {{ counts: [], bins: [] }};
            }}
            if (!factor || factor <= 1) {{
                return {{ counts: counts.slice(), bins: bins.slice() }};
            }}
            const n = counts.length;
            const newCounts = [];
            const newBins = [];
            for (let start = 0; start < n; start += factor) {{
                newBins.push(bins[start]);
                let sum = 0;
                for (let i = start; i < Math.min(start + factor, n); i++) {{
                    sum += counts[i];
                }}
                newCounts.push(sum);
            }}
            // último borde
            newBins.push(bins[bins.length - 1]);
            return {{ counts: newCounts, bins: newBins }};
        }}
        
        function updatePlot() {{
            if (!currentMarker || !currentMarker.data) return;
            
            const data = currentMarker.data;
            const ts = currentMarker.time_series || null;
            
            // --- Temporal series case ---
            if (currentMode === 'ts' && ts && ts.times && ts.times.length > 0) {{
                const times = ts.times;
                const p05 = ts.p05;
                const median = ts.median;
                const p95 = ts.p95;
                
                const traces = [
                    {{
                        x: times,
                        y: p05,
                        type: 'scatter',
                        mode: 'lines',
                        line: {{color: 'rgba(37,99,235,0)', width: 0}},
                        showlegend: false,
                        hoverinfo: 'skip'
                    }},
                    {{
                        x: times,
                        y: p95,
                        type: 'scatter',
                        mode: 'lines',
                        fill: 'tonexty',
                        fillcolor: 'rgba(37,99,235,0.22)',
                        line: {{color: 'rgba(37,99,235,0)', width: 0}},
                        name: hasComparison && ts.compare ? 'Banda 5–95 % (principal)' : 'Banda 5–95 %'
                    }},
                    {{
                        x: times,
                        y: median,
                        type: 'scatter',
                        mode: 'lines',
                        line: {{color: '#1d4ed8', width: 2}},
                        name: hasComparison && ts.compare ? 'Mediana (principal)' : 'Mediana'
                    }}
                ];
                
                if (hasComparison && ts.compare && ts.compare.times && ts.compare.times.length > 0) {{
                    const tc = ts.compare.times;
                    const p05c = ts.compare.p05;
                    const medianc = ts.compare.median;
                    const p95c = ts.compare.p95;
                    
                    traces.push(
                        {{
                            x: tc,
                            y: p05c,
                            type: 'scatter',
                            mode: 'lines',
                            line: {{color: 'rgba(239,68,68,0)', width: 0}},
                            showlegend: false,
                            hoverinfo: 'skip'
                        }},
                        {{
                            x: tc,
                            y: p95c,
                            type: 'scatter',
                            mode: 'lines',
                            fill: 'tonexty',
                            fillcolor: 'rgba(239,68,68,0.18)',
                            line: {{color: 'rgba(239,68,68,0)', width: 0}},
                            name: 'Banda 5–95 % (comparación)'
                        }},
                        {{
                            x: tc,
                            y: medianc,
                            type: 'scatter',
                            mode: 'lines',
                            line: {{color: '#ef4444', width: 2}},
                            name: 'Mediana (comparación)'
                        }}
                    );
                }}
                
                const yTitle = (currentScale === 'log')
                    ? 'Valor del parámetro (escala logarítmica)'
                    : 'Valor del parámetro';
                
                const layout = {{
                    height: 440,
                    template: 'plotly_white',
                    margin: {{ l: 70, r: 30, t: 30, b: 60 }},
                    xaxis: {{ 
                        title: 'Tiempo de modelo',
                        zeroline: false,
                        showgrid: true,
                        gridcolor: '#e5e7eb',
                        linecolor: '#9ca3af'
                    }},
                    yaxis: {{ 
                        title: yTitle,
                        type: (currentScale === 'log') ? 'log' : 'linear',
                        zeroline: false,
                        showgrid: true,
                        gridcolor: '#e5e7eb',
                        linecolor: '#9ca3af'
                    }},
                    showlegend: true
                }};
                
                Plotly.newPlot('plot-container', traces, layout, {{ responsive: true }});
                return;
            }}
            
            // --- Histogram case ---
            if (currentScale === 'linear' || !data.log) {{
                if (!data.linear || !data.linear.bins || !data.linear.counts) {{
                    document.getElementById('plot-container').innerHTML = '';
                    return;
                }}
                let linCounts = data.linear.counts.slice();
                let linBins = data.linear.bins.slice();
                
                const aggMain = aggregateHistogram(linCounts, linBins, currentBinFactor);
                const mainCenters = aggMain.bins.slice(0, -1).map((v, i) =>
                    (v + aggMain.bins[i + 1]) / 2
                );
                
                const traces = [{{
                    x: mainCenters,
                    y: aggMain.counts,
                    type: 'bar',
                    marker: {{ 
                        color: '#2563eb',
                        line: {{ color: '#111827', width: 0.8 }},
                        opacity: hasComparison && data.compare ? 0.7 : 0.9 
                    }},
                    name: hasComparison && data.compare ? 'Ensamble principal' : 'Frecuencia'
                }}];
                
                if (hasComparison && data.compare && !data.compare.error && data.compare.linear) {{
                    let cCounts = data.compare.linear.counts.slice();
                    let cBins = data.compare.linear.bins.slice();
                    const aggComp = aggregateHistogram(cCounts, cBins, currentBinFactor);
                    const compCenters = aggComp.bins.slice(0, -1).map((v, i) =>
                        (v + aggComp.bins[i + 1]) / 2
                    );
                    
                    traces.push({{
                        x: compCenters,
                        y: aggComp.counts,
                        type: 'bar',
                        marker: {{ 
                            color: '#ef4444',
                            line: {{ color: '#111827', width: 0.8 }},
                            opacity: 0.55 
                        }},
                        name: 'Ensamble de comparación'
                    }});
                }}
                
                const layout = {{
                    height: 440,
                    showlegend: hasComparison && data.compare && !data.compare.error,
                    template: 'plotly_white',
                    margin: {{ l: 70, r: 30, t: 30, b: 60 }},
                    xaxis: {{ 
                        title: 'Valor del parámetro',
                        zeroline: false,
                        showgrid: true,
                        gridcolor: '#e5e7eb',
                        linecolor: '#9ca3af'
                    }},
                    yaxis: {{ 
                        title: 'Frecuencia',
                        zeroline: false,
                        showgrid: true,
                        gridcolor: '#e5e7eb',
                        linecolor: '#9ca3af'
                    }},
                    barmode: hasComparison && data.compare && !data.compare.error ? 'overlay' : 'relative'
                }};
                
                Plotly.newPlot('plot-container', traces, layout, {{ responsive: true }});
            }} else {{
                if (!data.log || !data.log.bins_log || !data.log.counts) {{
                    document.getElementById('plot-container').innerHTML = '';
                    return;
                }}
                let logCounts = data.log.counts.slice();
                let logBins = data.log.bins_log.slice();
                
                const aggMain = aggregateHistogram(logCounts, logBins, currentBinFactor);
                const mainCenters = aggMain.bins.slice(0, -1).map((v, i) =>
                    (v + aggMain.bins[i + 1]) / 2
                );
                
                const traces = [{{
                    x: mainCenters,
                    y: aggMain.counts,
                    type: 'bar',
                    marker: {{ 
                        color: '#f97316',
                        line: {{ color: '#111827', width: 0.8 }},
                        opacity: hasComparison && data.compare && data.compare.log ? 0.7 : 0.9 
                    }},
                    name: hasComparison && data.compare && data.compare.log ? 'Ensamble principal' : 'Frecuencia'
                }}];
                
                if (hasComparison && data.compare && data.compare.log) {{
                    let cCounts = data.compare.log.counts.slice();
                    let cBins = data.compare.log.bins_log.slice();
                    const aggComp = aggregateHistogram(cCounts, cBins, currentBinFactor);
                    const compCenters = aggComp.bins.slice(0, -1).map((v, i) =>
                        (v + aggComp.bins[i + 1]) / 2
                    );
                    
                    traces.push({{
                        x: compCenters,
                        y: aggComp.counts,
                        type: 'bar',
                        marker: {{ 
                            color: '#8b5cf6',
                            line: {{ color: '#111827', width: 0.8 }},
                            opacity: 0.55 
                        }},
                        name: 'Ensamble de comparación'
                    }});
                }}
                
                const layout = {{
                    height: 440,
                    showlegend: hasComparison && data.compare && data.compare.log,
                    template: 'plotly_white',
                    margin: {{ l: 70, r: 30, t: 30, b: 60 }},
                    xaxis: {{ 
                        title: 'Valor del parámetro (log₁₀)',
                        tickformat: '.2f',
                        zeroline: false,
                        showgrid: true,
                        gridcolor: '#e5e7eb',
                        linecolor: '#9ca3af'
                    }},
                    yaxis: {{ 
                        title: 'Frecuencia',
                        zeroline: false,
                        showgrid: true,
                        gridcolor: '#e5e7eb',
                        linecolor: '#9ca3af'
                    }},
                    barmode: hasComparison && data.compare && data.compare.log ? 'overlay' : 'relative'
                }};
                
                Plotly.newPlot('plot-container', traces, layout, {{ responsive: true }});
            }}
        }}
        
        // Initial marker load
        updateMarkers();
    </script>
</body>
</html>"""

    return html


# ---------------------------------------------------------------------
# Main
# ---------------------------------------------------------------------
def main():
    base_dir = script_dir()

    # Change these if needed:
    csv_name = "ens_ies_v13.csv"
    csv_compare_name: Optional[str] = "ens_ies_v16.csv"

    csv_path = os.path.join(base_dir, csv_name)

    print("=" * 60)
    print("PANEL INTERACTIVO DE PARÁMETROS PILOTO (HTML standalone)")
    print("=" * 60)

    # 1) TPL
    print(f"\n[1/4] Leyendo archivos TPL en {base_dir}...")
    print("  Convirtiendo coordenadas desde EPSG:32719 (UTM 19S) a latitud/longitud...")
    tpl_df, required_params = parse_tpl_files_fast(base_dir, epsg_code=32719)
    print(f"  ✓ {len(tpl_df)} puntos piloto encontrados")
    print(f"  ✓ {tpl_df['tpl'].nunique()} archivos TPL")
    print(f"  ✓ Zonas: {sorted(tpl_df['zone'].unique())}")

    # 2) Main CSV
    print(f"\n[2/4] Leyendo datos de ensamble desde {csv_path}...")
    ens_df, param_mapping = read_ensemble_csv_optimized(csv_path, required_params)
    print(f"  ✓ {len(ens_df)} realizaciones")
    print(f"  ✓ {len(ens_df.columns)} parámetros utilizados")

    # 2b) Comparison CSV (optional)
    ens_df_compare = None
    if csv_compare_name is not None:
        csv_compare_path = os.path.join(base_dir, csv_compare_name)
        if os.path.exists(csv_compare_path):
            print(f"\n[2b] Leyendo ensamble de comparación desde {csv_compare_path}...")
            ens_df_compare, _ = read_ensemble_csv_optimized(csv_compare_path, required_params)
            print(f"  ✓ {len(ens_df_compare)} realizaciones de comparación")
            print(f"  ✓ {len(ens_df_compare.columns)} parámetros de comparación")
        else:
            print(f"\n[2b] No se encontró el CSV de comparación '{csv_compare_name}' en {base_dir}.")
            print("     Se continuará sin histogramas/bandas comparativas.")

    # 3) Temporal parameters (optional)
    temp_params_df = None
    temp_csv_path = os.path.join(base_dir, "temporal_parameters.csv")
    print(f"\n[3/4] Buscando parámetros temporales en {temp_csv_path}...")
    if os.path.exists(temp_csv_path):
        tmp = pd.read_csv(temp_csv_path)
        required_cols = {"Name", "model_time", "Zone"}
        if not required_cols.issubset(tmp.columns):
            print("  Advertencia: temporal_parameters.csv debe tener columnas 'Name', 'model_time' y 'Zone'. Se ignora.")
            temp_params_df = None
        else:
            tmp = tmp[tmp["Name"].isin(required_params)].copy()
            if tmp.empty:
                print("  No hay parámetros temporales que coincidan con los TPL. Se ignora.")
                temp_params_df = None
            else:
                temp_params_df = tmp
                print(f"  ✓ {len(temp_params_df)} filas de parámetros temporales válidas")
    else:
        print("  No se encontró temporal_parameters.csv. Solo se mostrarán histogramas.")

    # 4) Create dashboard (fully standalone HTML)
    print(f"\n[4/4] Creando panel interactivo (HTML standalone)...")
    dashboard_html = create_dashboard_html(
        tpl_df,
        ens_df,
        param_mapping,
        ens_df_compare=ens_df_compare,
        temp_params_df=temp_params_df
    )

    out_html = os.path.join(base_dir, "pilot_points_map_dashboard.html")
    with open(out_html, 'w', encoding='utf-8') as f:
        f.write(dashboard_html)

    print("\n" + "=" * 60)
    print("✓ PROCESO TERMINADO")
    print("=" * 60)
    print(f"Archivo HTML generado en: {out_html}")
    print("\nDespués de generarlo, puedes mover este .html a cualquier carpeta;")
    print("no necesita los CSV ni los TPL para funcionar (solo acceso a internet")
    print("para cargar Leaflet/Plotly desde CDN).")
    print("=" * 60)


if __name__ == "__main__":
    main()
