#!/usr/bin/env python
# -*- coding: utf-8 -*-
"""
Dashboard interactivo: mapa de puntos + series de tiempo por tipo + histograma por observación.

Entradas (en la MISMA carpeta del script):
- PointData.csv
    columnas: punto, este, norte
    (coordenadas UTM EPSG:32719)

- obsdata.csv
    columnas: obsnme, tipo, fecha, Vobs, peso, punto
    * obsnme: nombre de la observación (match con matrices, case-insensitive)
    * tipo: tipo de gráfico (ej. 'nivel', 'caudal', etc.)
    * fecha: fecha de la observación (formato dd-mm-yyyy)
    * Vobs: valor observado
    * peso: peso de la observación
    * punto: nombre del punto, para correlacionar con PointData.punto

- TLS_2026_IES.0.obs.csv  (ensemble principal de observaciones)
- TLS_2026_IES.6.obs.csv  (ensemble de comparación de observaciones)

Funcionalidad:
- Mapa base OSM con puntos de PointData convertidos de EPSG:32719 a lat/lon.
- Checkbox para mostrar/ocultar labels con nombres de pozos.
- Menú desplegable a la derecha para seleccionar un punto.
- Al hacer clic en un punto o elegirlo en el menú:
    * Un gráfico por "tipo" con serie temporal.
    * Cada gráfico muestra:
        - Puntos Vobs (solo peso ≠ 0)
        - Banda 5–95 % + mediana de la matriz principal (azul, si existe)
        - Banda 5–95 % + mediana de la matriz de comparación (rojo, si existe)
- Al hacer clic en un punto de la serie (líneas o Vobs):
    * Se muestra un histograma (ensemble principal) con líneas verticales
      indicando medias y bandas de principal y comparación, y el valor observado.
"""

import os
import json
import uuid
from typing import Optional, Tuple, List, Dict

import numpy as np
import pandas as pd
from pyproj import Transformer


# =========================
# Configuración
# =========================

POINTS_CSV = "PointData.csv"
OBSDATA_CSV = "obsdata.csv"

ENSEMBLE_MAIN_CSV = "TLS_2026_IES.0.obs.csv"
ENSEMBLE_COMPARE_CSV = "TLS_2026_IES.3.obs.csv"

EPSG_UTM = 32719  # EPSG:32719 (UTM 19S)


# =========================
# Helpers
# =========================

def script_dir() -> str:
    """Carpeta donde vive el script."""
    try:
        base = os.path.dirname(os.path.abspath(__file__))
        if base:
            return base
    except NameError:
        pass
    return os.getcwd()


def convert_to_json_serializable(obj):
    """Convierte tipos numpy/pandas a tipos nativos para JSON."""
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
        return [convert_to_json_serializable(x) for x in obj]
    else:
        return obj


def load_ensemble_case_insensitive(
    ens_path: str,
    obs_df: pd.DataFrame
) -> Tuple[Optional[pd.DataFrame], Optional[List[str]]]:
    """
    Lee una matriz de ensemble y la recorta a las observaciones presentes en obs_df,
    haciendo match SIN distinguir mayúsculas/minúsculas.

    Devuelve:
    - DataFrame con columnas en minúsculas (keys: obsnme.lower()) o None si no hay match.
    - Lista de columnas originales usadas (para logging) o None.
    """
    if not os.path.exists(ens_path):
        return None, None

    ens_full = pd.read_csv(ens_path)

    obs_names_lower = obs_df["obsnme"].astype(str).str.lower().unique()
    obs_lower_set = set(obs_names_lower)

    use_cols = [c for c in ens_full.columns if c.lower() in obs_lower_set]
    if not use_cols:
        return None, None

    ens_sub = ens_full[use_cols].copy()
    rename_dict = {c: c.lower() for c in use_cols}
    ens_sub.rename(columns=rename_dict, inplace=True)

    return ens_sub, use_cols


def build_markers_dataframe(
    points_df: pd.DataFrame,
    obs_df: pd.DataFrame,
    ens_main: Optional[pd.DataFrame],
    ens_compare: Optional[pd.DataFrame]
):
    """
    Construye la estructura de marcadores con series por tipo para cada punto.

    Retorna:
    - markers: lista de diccionarios con info de cada punto y sus series.
    - center_lat, center_lon: coordenadas para centrar el mapa.
    """
    if points_df.empty:
        raise RuntimeError("PointData.csv no tiene filas.")

    # Convertir coordenadas UTM (EPSG:32719) a lat/lon (WGS84)
    transformer = Transformer.from_crs(f"EPSG:{EPSG_UTM}", "EPSG:4326", always_xy=True)
    x = points_df["este"].values
    y = points_df["norte"].values
    lon, lat = transformer.transform(x, y)

    points_df = points_df.copy()
    points_df["lon"] = lon
    points_df["lat"] = lat

    # DEBUG mínimo para revisar rangos de coordenadas
    print("Rango UTM este (X):", float(points_df["este"].min()), "→", float(points_df["este"].max()))
    print("Rango UTM norte (Y):", float(points_df["norte"].min()), "→", float(points_df["norte"].max()))
    print("Rango lon (°):", float(points_df["lon"].min()), "→", float(points_df["lon"].max()))
    print("Rango lat (°):", float(points_df["lat"].min()), "→", float(points_df["lat"].max()))

    center_lat = float(points_df["lat"].mean())
    center_lon = float(points_df["lon"].mean())

    # Nombres de puntos como string
    points_df["punto"] = points_df["punto"].astype(str)
    point_names = set(points_df["punto"].tolist())

    # Usar columna "punto" directamente desde obsdata
    obs_df = obs_df.copy()
    obs_df["punto"] = obs_df["punto"].astype(str)
    obs_df["obsnme"] = obs_df["obsnme"].astype(str)

    # Solo observaciones cuyo punto existe en PointData
    obs_df = obs_df[obs_df["punto"].isin(point_names)].copy()

    # Parsear fechas (dd-mm-yyyy) y guardarlas en ISO para Plotly
    obs_df["fecha"] = pd.to_datetime(
        obs_df["fecha"], format="%d-%m-%Y", errors="coerce"
    )
    obs_df = obs_df.dropna(subset=["fecha"])

    # Ordenar por fecha
    obs_df = obs_df.sort_values("fecha")

    has_main = ens_main is not None and not ens_main.empty
    has_compare = ens_compare is not None and not ens_compare.empty

    markers = []

    for _, prow in points_df.iterrows():
        p_name = str(prow["punto"])
        lat_p = float(prow["lat"])
        lon_p = float(prow["lon"])
        x_utm = float(prow["este"])
        y_utm = float(prow["norte"])

        sub_obs = obs_df[obs_df["punto"] == p_name]
        if sub_obs.empty:
            series_by_type: Dict[str, dict] = {}
        else:
            series_by_type = {}

            # Para cada "tipo" construimos la serie
            for tipo, g in sub_obs.groupby("tipo"):
                g = g.sort_values("fecha")

                # Fechas en formato ISO (para eje tipo "date" en Plotly),
                # pero ticks se mostrarán en dd-mm-yyyy
                times_all = g["fecha"].dt.strftime("%Y-%m-%d").tolist()
                vobs_all = g["Vobs"].tolist()
                names_all = g["obsnme"].astype(str).tolist()
                names_lower = [n.lower() for n in names_all]
                pesos_all = g["peso"].values

                # --- Precalcular histogramas por observación (ensemble principal) y stats (comp) ---
                hist_main: Dict[str, dict] = {}
                hist_compare: Dict[str, dict] = {}

                if has_main:
                    for i, name_l in enumerate(names_lower):
                        if name_l in ens_main.columns and name_l not in hist_main:
                            vals = ens_main[name_l].to_numpy()
                            vals = vals[np.isfinite(vals)]
                            if vals.size > 0:
                                if vals.size > 5000:
                                    vals = np.random.choice(vals, 5000, replace=False)
                                counts, bins = np.histogram(vals, bins=30)
                                mean = float(np.mean(vals))
                                p05 = float(np.percentile(vals, 5))
                                p95 = float(np.percentile(vals, 95))
                                vobs_val = float(vobs_all[i])

                                hist_main[name_l] = {
                                    "bins": bins.tolist(),
                                    "counts": counts.tolist(),
                                    "mean": mean,
                                    "p05": p05,
                                    "p95": p95,
                                    "vobs": vobs_val
                                }

                if has_compare:
                    for i, name_l in enumerate(names_lower):
                        if name_l in ens_compare.columns and name_l not in hist_compare:
                            vals = ens_compare[name_l].to_numpy()
                            vals = vals[np.isfinite(vals)]
                            if vals.size > 0:
                                if vals.size > 5000:
                                    vals = np.random.choice(vals, 5000, replace=False)
                                mean_c = float(np.mean(vals))
                                p05_c = float(np.percentile(vals, 5))
                                p95_c = float(np.percentile(vals, 95))
                                hist_compare[name_l] = {
                                    "mean": mean_c,
                                    "p05": p05_c,
                                    "p95": p95_c
                                }

                # --- Vobs solo para peso != 0 (no se grafican Vobs con peso 0) ---
                mask_vobs = pesos_all != 0
                times_vobs = [t for t, m in zip(times_all, mask_vobs) if m]
                vobs_v = [v for v, m in zip(vobs_all, mask_vobs) if m]
                obs_vobs = [nl for nl, m in zip(names_lower, mask_vobs) if m]

                series_data = {
                    "times_vobs": times_vobs,
                    "vobs": vobs_v,
                    "obs_vobs": obs_vobs
                }

                # --- Banda principal (con times_main y obs_main) ---
                if has_main:
                    mask_main = [nl in ens_main.columns for nl in names_lower]
                    if any(mask_main):
                        times_main = [t for t, m in zip(times_all, mask_main) if m]
                        obs_main = [nl for nl, m in zip(names_lower, mask_main) if m]
                        cols_main = obs_main  # ya están en minúsculas

                        values_matrix = ens_main[cols_main].to_numpy()
                        p05 = np.nanpercentile(values_matrix, 5, axis=0).tolist()
                        p50 = np.nanpercentile(values_matrix, 50, axis=0).tolist()
                        p95 = np.nanpercentile(values_matrix, 95, axis=0).tolist()

                        series_data.update({
                            "times_main": times_main,
                            "obs_main": obs_main,
                            "p05": p05,
                            "median": p50,
                            "p95": p95,
                            "n_real": int(values_matrix.shape[0]),
                        })

                # --- Banda comparación (con times y obs_comp) ---
                if has_compare:
                    mask_c = [nl in ens_compare.columns for nl in names_lower]
                    if any(mask_c):
                        times_comp = [t for t, m in zip(times_all, mask_c) if m]
                        obs_comp = [nl for nl, m in zip(names_lower, mask_c) if m]
                        cols_comp = obs_comp

                        values_matrix_c = ens_compare[cols_comp].to_numpy()
                        p05_c = np.nanpercentile(values_matrix_c, 5, axis=0).tolist()
                        p50_c = np.nanpercentile(values_matrix_c, 50, axis=0).tolist()
                        p95_c = np.nanpercentile(values_matrix_c, 95, axis=0).tolist()

                        series_data["compare"] = {
                            "times": times_comp,
                            "obs": obs_comp,
                            "p05": p05_c,
                            "median": p50_c,
                            "p95": p95_c,
                            "n_real": int(values_matrix_c.shape[0]),
                        }

                # --- Mapa de histogramas por observación ---
                hist_dict: Dict[str, dict] = {}
                for name_l in names_lower:
                    if name_l in hist_main or name_l in hist_compare:
                        entry = {}
                        if name_l in hist_main:
                            entry["main"] = hist_main[name_l]
                        if name_l in hist_compare:
                            entry["compare"] = hist_compare[name_l]
                        hist_dict[name_l] = entry

                series_data["hist"] = hist_dict

                series_by_type[str(tipo)] = series_data

        marker = {
            "id": str(uuid.uuid4()),
            "punto": p_name,
            "lat": lat_p,
            "lon": lon_p,
            "x_utm": x_utm,
            "y_utm": y_utm,
            "series": series_by_type,  # dict tipo -> datos
        }
        markers.append(marker)

    return markers, center_lat, center_lon


def create_dashboard_html(markers, center_lat, center_lon,
                          has_main: bool, has_compare: bool) -> str:
    """Genera el HTML del dashboard usando placeholders para evitar problemas de llaves."""
    markers_json = convert_to_json_serializable(markers)
    markers_str = json.dumps(markers_json)
    center_lat_str = f"{center_lat:.6f}"
    center_lon_str = f"{center_lon:.6f}"

    template = r"""<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <title>Mapa de observaciones y series de tiempo</title>
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"/>
    <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
    <script src="https://cdn.plot.ly/plotly-2.27.0.min.js"></script>
    <style>
        * {
            margin: 0;
            padding: 0;
            box-sizing: border-box;
        }
        body {
            font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
            overflow: hidden;
            background: #f3f4f6;
            color: #111827;
        }
        #container {
            display: flex;
            height: 100vh;
            width: 100vw;
        }
        #map-panel {
            flex: 0 0 45%;
            position: relative;
            border-right: 1px solid #d1d5db;
        }
        #map {
            width: 100%;
            height: 100%;
        }
        #map-overlay {
            position: absolute;
            top: 12px;
            left: 12px;
            z-index: 1000;
            background: rgba(255,255,255,0.96);
            padding: 8px 10px;
            border-radius: 8px;
            box-shadow: 0 4px 10px rgba(15,23,42,0.2);
            font-size: 12px;
            border: 1px solid #e5e7eb;
        }
        #map-overlay label {
            cursor: pointer;
            display: flex;
            align-items: center;
            gap: 6px;
            color: #374151;
            margin-bottom: 4px;
        }
        #map-overlay .legend-text {
            font-size: 11px;
            color: #6b7280;
        }
        #hist-panel {
            flex: 0 0 55%;
            display: flex;
            flex-direction: column;
            padding: 14px 18px;
            background: #f9fafb;
            overflow-y: auto;
        }
        h2 {
            font-size: 18px;
            margin-bottom: 2px;
        }
        .subtitle {
            font-size: 12px;
            color: #6b7280;
            margin-bottom: 10px;
        }
        #selector-box {
            margin-bottom: 10px;
        }
        #selector-box label {
            font-size: 12px;
            color: #4b5563;
            display: block;
            margin-bottom: 3px;
        }
        #point-select {
            width: 100%;
            padding: 5px 8px;
            font-size: 12px;
            border-radius: 6px;
            border: 1px solid #d1d5db;
            background: #ffffff;
        }
        #info-box {
            background: #ffffff;
            border-radius: 8px;
            padding: 8px 10px;
            box-shadow: 0 2px 6px rgba(15,23,42,0.08);
            border: 1px solid #e5e7eb;
            margin-bottom: 8px;
        }
        #point-name {
            font-size: 14px;
            font-weight: 600;
            margin-bottom: 2px;
        }
        #point-meta {
            font-size: 11px;
            color: #6b7280;
        }
        #plot-container {
            margin-top: 6px;
            display: flex;
            flex-direction: column;
            gap: 10px;
        }
        .placeholder {
            margin-top: 20px;
            text-align: center;
            color: #9ca3af;
            font-size: 13px;
        }
        .plot-wrapper {
            background: #ffffff;
            border-radius: 8px;
            box-shadow: 0 2px 6px rgba(15,23,42,0.08);
            border: 1px solid #e5e7eb;
            padding: 8px;
        }
        .plot-title {
            font-size: 13px;
            font-weight: 600;
            margin-bottom: 2px;
            padding: 0 4px;
        }
        .plot-subtitle {
            font-size: 11px;
            color: #6b7280;
            margin-bottom: 4px;
            padding: 0 4px;
        }
        .well-label {
            font-size: 11px;
            color: #111827;
            text-shadow: 0 0 3px rgba(255,255,255,0.9);
            font-weight: 600;
            white-space: nowrap;
            max-width: none;
        }
        #hist-detail-box {
            margin-top: 10px;
        }
    </style>
</head>
<body>
    <div id="container">
        <div id="map-panel">
            <div id="map"></div>
            <div id="map-overlay">
                <label>
                    <input type="checkbox" id="toggle-labels" checked>
                    Mostrar nombres de pozos
                </label>
                <div class="legend-text">
                    Fondo: mapa base OpenStreetMap
                </div>
            </div>
        </div>
        <div id="hist-panel">
            <div>
                <h2>Series de tiempo por punto</h2>
                <div class="subtitle">
                    Selecciona un punto para visualizar las series temporales por tipo y el comportamiento del ensemble.
                </div>
            </div>
            <div id="selector-box">
                <label for="point-select">Punto:</label>
                <select id="point-select">
                    <option value="">— Selecciona un punto —</option>
                </select>
            </div>
            <div id="info-box">
                <div id="point-name">Sin punto seleccionado</div>
                <div id="point-meta">
                    Selecciona un punto en el mapa o en el menú para comenzar.
                </div>
            </div>
            <div id="plot-container">
                <div class="placeholder">
                    Selecciona un punto del mapa o del menú para visualizar los gráficos.
                </div>
            </div>
            <div id="hist-detail-box">
                <div class="plot-wrapper" id="hist-detail-wrapper" style="display:none; margin-top:10px;">
                    <div class="plot-title" id="hist-detail-title"></div>
                    <div class="plot-subtitle" id="hist-detail-subtitle"></div>
                    <div id="hist-detail-plot" style="width:100%; height:260px;"></div>
                </div>
            </div>
        </div>
    </div>

    <script>
        const markersData = __MARKERS__;
        const hasMain = __HAS_MAIN__;
        const hasCompare = __HAS_COMPARE__;

        // Índice por nombre de punto
        const markersIndex = {};
        markersData.forEach(m => {
            markersIndex[m.punto] = m;
        });

        // Crear mapa solo con OSM
        const map = L.map('map', {
            zoomSnap: 0.25
        }).setView([__CENTER_LAT__, __CENTER_LON__], 11);

        const osmLayer = L.tileLayer(
            'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
            {
                attribution: '© OpenStreetMap colaboradores'
            }
        );
        osmLayer.addTo(map);

        // Capas para marcadores y labels
        const markerLayer = L.layerGroup().addTo(map);
        const labelLayer = L.layerGroup();

        // Crear marcadores y labels
        markersData.forEach(m => {
            const marker = L.circleMarker([m.lat, m.lon], {
                radius: 6,
                color: '#0f172a',
                fillColor: '#2563eb',
                fillOpacity: 0.85,
                weight: 1.3
            });
            marker.bindTooltip(m.punto);
            marker.on('click', () => {
                const select = document.getElementById('point-select');
                if (select) {
                    select.value = m.punto;
                }
                renderPoint(m);
                map.setView([m.lat, m.lon], map.getZoom());
            });
            markerLayer.addLayer(marker);

            const label = L.marker([m.lat, m.lon], {
                interactive: false,
                icon: L.divIcon({
                    className: 'well-label',
                    html: m.punto
                })
            });
            labelLayer.addLayer(label);
        });

        // Toggle labels
        const toggleLabels = document.getElementById('toggle-labels');
        if (toggleLabels && toggleLabels.checked) {
            labelLayer.addTo(map);
        }
        if (toggleLabels) {
            toggleLabels.addEventListener('change', () => {
                if (toggleLabels.checked) {
                    labelLayer.addTo(map);
                } else {
                    map.removeLayer(labelLayer);
                }
            });
        }

        // Poblar menú desplegable de puntos
        const selectEl = document.getElementById('point-select');
        if (selectEl) {
            const puntos = Object.keys(markersIndex).sort((a, b) => a.localeCompare(b, 'es'));
            puntos.forEach(p => {
                const opt = document.createElement('option');
                opt.value = p;
                opt.textContent = p;
                selectEl.appendChild(opt);
            });

            selectEl.addEventListener('change', () => {
                const val = selectEl.value;
                if (val && markersIndex[val]) {
                    const m = markersIndex[val];
                    renderPoint(m);
                    map.setView([m.lat, m.lon], map.getZoom());
                }
            });
        }

        function renderHistogramDetail(serie, obsId, tipo, punto) {
            const wrapper = document.getElementById('hist-detail-wrapper');
            const titleEl = document.getElementById('hist-detail-title');
            const subtitleEl = document.getElementById('hist-detail-subtitle');
            const plotDiv = document.getElementById('hist-detail-plot');

            if (!serie.hist || !serie.hist[obsId] || !serie.hist[obsId].main) {
                wrapper.style.display = 'none';
                return;
            }
            const h = serie.hist[obsId];
            const hMain = h.main;
            const hComp = h.compare || null;

            const bins = hMain.bins;
            const counts = hMain.counts;
            if (!bins || !counts || bins.length < 2) {
                wrapper.style.display = 'none';
                return;
            }

            const binCenters = bins.slice(0, -1).map((v, i) => (v + bins[i + 1]) / 2);
            const maxCount = Math.max(...counts, 1);
            const yMax = maxCount * 1.3;

            titleEl.textContent = `Histograma – Punto ${punto}, tipo ${tipo}`;
            subtitleEl.textContent = `Observación: ${obsId}`;

            const traces = [];

            // Hist principal
            traces.push({
                x: binCenters,
                y: counts,
                type: 'bar',
                marker: {
                    color: '#dbeafe',
                    line: {color: '#1d4ed8', width: 0.6}
                },
                name: 'Distribución principal'
            });

            // Helper para líneas verticales
            function vline(xVal, color, dash, name) {
                return {
                    x: [xVal, xVal],
                    y: [0, yMax],
                    type: 'scatter',
                    mode: 'lines',
                    line: {color, width: 2, dash},
                    name,
                    hoverinfo: 'x+name'
                };
            }

            // Principal: media, p05, p95
            traces.push(vline(hMain.p05, '#1d4ed8', 'dot', 'P05 principal'));
            traces.push(vline(hMain.mean, '#1d4ed8', 'solid', 'Media principal'));
            traces.push(vline(hMain.p95, '#1d4ed8', 'dot', 'P95 principal'));

            // Comparación (si existe)
            if (hComp) {
                traces.push(vline(hComp.p05, '#b91c1c', 'dot', 'P05 comparación'));
                traces.push(vline(hComp.mean, '#b91c1c', 'solid', 'Media comparación'));
                traces.push(vline(hComp.p95, '#b91c1c', 'dot', 'P95 comparación'));
            }

            // Observado
            if (typeof hMain.vobs === 'number') {
                traces.push(vline(hMain.vobs, '#111827', 'dashdot', 'Vobs'));
            }

            const layout = {
                margin: {l: 60, r: 30, t: 30, b: 40},
                template: 'plotly_white',
                bargap: 0.05,
                font: {
                    family: 'Segoe UI, Arial, sans-serif',
                    size: 11,
                    color: '#111827'
                },
                paper_bgcolor: '#ffffff',
                plot_bgcolor: '#ffffff',
                xaxis: {
                    title: '',
                    showgrid: true,
                    gridcolor: '#e5e7eb',
                    zeroline: false,
                    linecolor: '#9ca3af',
                    linewidth: 1,
                    ticks: 'outside'
                },
                yaxis: {
                    title: 'Frecuencia',
                    showgrid: true,
                    gridcolor: '#e5e7eb',
                    zeroline: false,
                    linecolor: '#9ca3af',
                    linewidth: 1,
                    ticks: 'outside'
                },
                legend: {
                    orientation: 'h',
                    yanchor: 'bottom',
                    y: -0.2,
                    xanchor: 'center',
                    x: 0.5
                }
            };

            wrapper.style.display = 'block';
            Plotly.newPlot(plotDiv, traces, layout, {responsive: true});
        }

        function renderPoint(m) {
            const infoName = document.getElementById('point-name');
            const infoMeta = document.getElementById('point-meta');
            const plotContainer = document.getElementById('plot-container');

            infoName.textContent = `Punto: ${m.punto}`;
            infoMeta.textContent = `Se muestran las series temporales por tipo y su correspondiente banda de incertidumbre.`;

            // Limpiar plots previos
            plotContainer.innerHTML = '';

            // Ocultar histograma detalle hasta que se haga click
            const histWrapper = document.getElementById('hist-detail-wrapper');
            if (histWrapper) histWrapper.style.display = 'none';

            const tipos = Object.keys(m.series || {});

            if (tipos.length === 0) {
                plotContainer.innerHTML = '<div class="placeholder">Este punto no tiene observaciones asociadas.</div>';
                return;
            }

            tipos.forEach((tipo, idx) => {
                const serie = m.series[tipo];

                const wrapper = document.createElement('div');
                wrapper.className = 'plot-wrapper';

                const title = document.createElement('div');
                title.className = 'plot-title';
                title.textContent = `Tipo: ${tipo}`;
                wrapper.appendChild(title);

                // Subtítulo SOLO en el primer gráfico
                if (idx === 0) {
                    const subtitle = document.createElement('div');
                    subtitle.className = 'plot-subtitle';

                    const hasMainSeries = serie.p05 && serie.median && serie.p95;
                    const hasCompareSeries = serie.compare && serie.compare.p05 && serie.compare.median && serie.compare.p95;

                    if (hasMainSeries && hasCompareSeries) {
                        subtitle.textContent = 'Ensemble principal (azul), comparación (rojo) y observaciones (negro).';
                    } else if (hasMainSeries) {
                        subtitle.textContent = 'Ensemble principal (azul) y observaciones (negro).';
                    } else if (hasCompareSeries) {
                        subtitle.textContent = 'Ensemble de comparación (rojo) y observaciones (negro).';
                    } else {
                        subtitle.textContent = 'Solo observaciones (negro).';
                    }
                    wrapper.appendChild(subtitle);
                }

                const divPlot = document.createElement('div');
                divPlot.style.width = '100%';
                divPlot.style.height = '260px';
                wrapper.appendChild(divPlot);

                plotContainer.appendChild(wrapper);

                // Construir trazas
                const traces = [];

                const hasMainSeries = serie.p05 && serie.median && serie.p95;
                const hasCompareSeries = serie.compare && serie.compare.p05 && serie.compare.median && serie.compare.p95;

                // Ensemble principal (azul) - debajo
                if (hasMainSeries) {
                    const tMain = serie.times_main || [];
                    const p05 = serie.p05;
                    const median = serie.median;
                    const p95 = serie.p95;
                    const obsMain = serie.obs_main || [];

                    traces.push(
                        {
                            x: tMain,
                            y: p05,
                            type: 'scatter',
                            mode: 'lines',
                            line: {color: 'rgba(37,99,235,0)', width: 0},
                            showlegend: false,
                            hoverinfo: 'skip',
                            customdata: obsMain
                        },
                        {
                            x: tMain,
                            y: p95,
                            type: 'scatter',
                            mode: 'lines',
                            fill: 'tonexty',
                            fillcolor: 'rgba(37,99,235,0.18)',
                            line: {color: 'rgba(37,99,235,0)', width: 0},
                            showlegend: false,
                            customdata: obsMain
                        },
                        {
                            x: tMain,
                            y: median,
                            type: 'scatter',
                            mode: 'lines',
                            line: {color: '#1d4ed8', width: 2},
                            name: 'Ensemble principal',
                            showlegend: (idx === 0),
                            customdata: obsMain,
                            hovertemplate: 'Fecha: %{x|%d-%m-%Y}<br>Valor: %{y:.3g}<extra>Ensemble principal</extra>'
                        }
                    );
                }

                // Ensemble de comparación (rojo) - por encima
                if (hasCompareSeries) {
                    const tc = serie.compare.times;
                    const p05c = serie.compare.p05;
                    const medianc = serie.compare.median;
                    const p95c = serie.compare.p95;
                    const obsComp = serie.compare.obs || [];

                    traces.push(
                        {
                            x: tc,
                            y: p05c,
                            type: 'scatter',
                            mode: 'lines',
                            line: {color: 'rgba(185,28,28,0)', width: 0},
                            showlegend: false,
                            hoverinfo: 'skip',
                            customdata: obsComp
                        },
                        {
                            x: tc,
                            y: p95c,
                            type: 'scatter',
                            mode: 'lines',
                            fill: 'tonexty',
                            fillcolor: 'rgba(248,113,113,0.18)',
                            line: {color: 'rgba(185,28,28,0)', width: 0},
                            showlegend: false,
                            customdata: obsComp
                        },
                        {
                            x: tc,
                            y: medianc,
                            type: 'scatter',
                            mode: 'lines',
                            line: {color: '#b91c1c', width: 2},
                            name: 'Ensemble comparación',
                            showlegend: (idx === 0),
                            customdata: obsComp,
                            hovertemplate: 'Fecha: %{x|%d-%m-%Y}<br>Valor: %{y:.3g}<extra>Ensemble comparación</extra>'
                        }
                    );
                }

                // Puntos observados (negro, solo peso ≠ 0)
                const tV = serie.times_vobs || [];
                const vV = serie.vobs || [];
                const obsV = serie.obs_vobs || [];
                if (tV.length > 0) {
                    traces.push({
                        x: tV,
                        y: vV,
                        type: 'scatter',
                        mode: 'markers',
                        marker: {
                            color: '#111827',
                            size: 6,
                            symbol: 'circle',
                            line: {color: '#ffffff', width: 0.5}
                        },
                        name: 'Observaciones',
                        showlegend: (idx === 0),
                        customdata: obsV,
                        hovertemplate: 'Fecha: %{x|%d-%m-%Y}<br>Vobs: %{y:.3g}<extra>Observación</extra>'
                    });
                }

                const layout = {
                    margin: {l: 70, r: 30, t: 10, b: 65},
                    template: 'plotly_white',
                    hovermode: 'x unified',
                    font: {
                        family: 'Segoe UI, Arial, sans-serif',
                        size: 11,
                        color: '#111827'
                    },
                    paper_bgcolor: '#ffffff',
                    plot_bgcolor: '#ffffff',
                    xaxis: {
                        title: 'Fecha',
                        type: 'date',
                        tickformat: '%d-%m-%Y',
                        showgrid: true,
                        gridcolor: '#e5e7eb',
                        zeroline: false,
                        linecolor: '#9ca3af',
                        linewidth: 1,
                        ticks: 'outside',
                        tickangle: -45
                    },
                    yaxis: {
                        title: 'Valor observado / simulado',
                        showgrid: true,
                        gridcolor: '#e5e7eb',
                        zeroline: false,
                        linecolor: '#9ca3af',
                        linewidth: 1,
                        ticks: 'outside'
                    },
                    showlegend: (idx === 0),
                    legend: {
                        orientation: 'h',
                        yanchor: 'bottom',
                        y: 1.08,
                        xanchor: 'center',
                        x: 0.5
                    }
                };

                Plotly.newPlot(divPlot, traces, layout, {responsive: true});

                // Click en series para mostrar histograma
                divPlot.on('plotly_click', function(ev) {
                    if (!ev.points || ev.points.length === 0) return;
                    const pt = ev.points[0];
                    const obsId = pt.customdata;
                    if (!obsId) return;
                    renderHistogramDetail(serie, obsId, tipo, m.punto);
                });
            });
        }
    </script>
</body>
</html>
"""

    html = (
        template
        .replace("__MARKERS__", markers_str)
        .replace("__HAS_MAIN__", "true" if has_main else "false")
        .replace("__HAS_COMPARE__", "true" if has_compare else "false")
        .replace("__CENTER_LAT__", center_lat_str)
        .replace("__CENTER_LON__", center_lon_str)
    )
    return html


# =========================
# Main
# =========================

def main():
    base = script_dir()
    print("=" * 60)
    print("DASHBOARD MAPA + SERIES DE TIEMPO POR PUNTO + HISTOGRAMA")
    print("=" * 60)

    points_path = os.path.join(base, POINTS_CSV)
    obs_path = os.path.join(base, OBSDATA_CSV)
    ens_main_path = os.path.join(base, ENSEMBLE_MAIN_CSV)
    ens_comp_path = os.path.join(base, ENSEMBLE_COMPARE_CSV)

    if not os.path.exists(points_path):
        raise FileNotFoundError(f"No se encontró {POINTS_CSV} en {base}")
    if not os.path.exists(obs_path):
        raise FileNotFoundError(f"No se encontró {OBSDATA_CSV} en {base}")

    # 1) Leer puntos
    print(f"[1/5] Leyendo puntos desde {points_path}...")
    points_df = pd.read_csv(points_path)
    required_cols_points = {"punto", "este", "norte"}
    if not required_cols_points.issubset(points_df.columns):
        raise ValueError(f"{POINTS_CSV} debe contener las columnas: {sorted(required_cols_points)}")

    # 2) Leer obsdata
    print(f"[2/5] Leyendo observaciones desde {obs_path}...")
    obs_df = pd.read_csv(obs_path)
    required_cols_obs = {"obsnme", "tipo", "fecha", "Vobs", "peso", "punto"}
    if not required_cols_obs.issubset(obs_df.columns):
        raise ValueError(f"{OBSDATA_CSV} debe contener las columnas: {sorted(required_cols_obs)}")

    print(f"  ✓ {len(obs_df)} filas de observaciones totales (peso puede ser 0 o ≠ 0)")

    # 3) Leer ensemble principal (case-insensitive)
    print(f"[3/5] Buscando ensemble principal en {ens_main_path}...")
    ens_main, used_cols_main = load_ensemble_case_insensitive(ens_main_path, obs_df)
    if ens_main is not None:
        print(f"  ✓ Ensemble principal: {len(ens_main)} realizaciones, {len(used_cols_main)} observaciones usadas")
    else:
        print("  ⚠ No se pudo usar el ensemble principal (archivo inexistente o sin columnas que hagan match).")

    # 4) Leer ensemble de comparación (case-insensitive)
    print(f"[4/5] Buscando ensemble de comparación en {ens_comp_path}...")
    ens_comp, used_cols_comp = load_ensemble_case_insensitive(ens_comp_path, obs_df)
    if ens_comp is not None:
        print(f"  ✓ Ensemble comparación: {len(ens_comp)} realizaciones, {len(used_cols_comp)} observaciones usadas")
    else:
        print("  ⚠ No se pudo usar el ensemble de comparación (archivo inexistente o sin columnas que hagan match).")

    # 5) Construir marcadores y HTML
    print("[5/5] Construyendo estructura de marcadores...")
    markers, center_lat, center_lon = build_markers_dataframe(points_df, obs_df, ens_main, ens_comp)
    print(f"  ✓ {len(markers)} puntos en el mapa")

    html = create_dashboard_html(
        markers,
        center_lat,
        center_lon,
        has_main=(ens_main is not None),
        has_compare=(ens_comp is not None)
    )
    out_path = os.path.join(base, "obs_points_map_dashboard.html")
    with open(out_path, "w", encoding="utf-8") as f:
        f.write(html)

    print("\n" + "=" * 60)
    print("✓ PROCESO TERMINADO")
    print("=" * 60)
    print(f"Archivo HTML generado en: {out_path}")
    print("\nCaracterísticas:")
    print("  • Mapa base OSM con puntos en EPSG:32719 convertidos a lat/lon.")
    print("  • Checkbox para mostrar/ocultar labels de nombres de pozos.")
    print("  • Menú desplegable con la lista de puntos disponibles.")
    print("  • Gráficos con estética tipo informe: fondo blanco, grids suaves, ejes con bordes, leyenda superior horizontal.")
    print("  • Vobs (solo peso ≠ 0) + banda 5–95 % + mediana de matriz principal (azul) y/o comparación (rojo).")
    print("  • Click sobre la serie → histograma con barras y líneas verticales de resumen.")
    print("=" * 60)


if __name__ == "__main__":
    main()
