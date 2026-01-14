import os
import pandas as pd
import pyproj
import numpy as np
import json
import matplotlib.pyplot as plt
from functools import lru_cache
import time
from datetime import datetime
import geopandas as gpd
# New imports for PDF generation
import warnings
warnings.filterwarnings('ignore')


@lru_cache(maxsize=None)
def create_transformer():
    """Create and cache the coordinate transformer."""
    return pyproj.Transformer.from_crs("EPSG:32719", "EPSG:4326", always_xy=True)

def normalize_date(date_str):
    """Normalize date string to DD-MM-YYYY HH:MM:SS format."""
    try:
        # Parse the date string
        date_obj = pd.to_datetime(date_str, format='%d-%m-%Y %H:%M:%S')
        # Return in standard format
        return date_obj.strftime('%d-%m-%Y %H:%M:%S')
    except:
        return None

def excel_to_dict(file_path):
    t0 = time.time()

    # Read all sheets at once using calamine
    xls = pd.read_excel(file_path, sheet_name=None, engine='calamine')
    print(f"Opened Excel file in {time.time() - t0:.2f} seconds")

    result = {}

    # Iterate directly over sheet name and DataFrame pairs
    for sheet_name, df in xls.items():
        t_sheet = time.time()
        
        if {'punto', 'fecha'}.issubset(df.columns):
            t_proc = time.time()
            # Modified date handling to preserve time information
            df['fecha'] = pd.to_datetime(df['fecha'], errors='coerce').dt.strftime('%d-%m-%Y %H:%M:%S')
            
            # Check for 'grupo' and 'peso' columns
            has_grupo = 'grupo' in df.columns
            has_peso = 'peso' in df.columns
            
            # If peso column exists, convert to numeric
            if has_peso:
                df['peso'] = pd.to_numeric(df['peso'], errors='coerce')
                print(f"    Sheet '{sheet_name}' has 'peso' column - will filter by weight")
                
            if has_grupo:
                print(f"    Sheet '{sheet_name}' has 'grupo' column - will organize by group")
            
            grouped = df.groupby('punto')
            result[sheet_name] = {
                punto: group.drop(columns='punto').to_dict(orient='list')
                for punto, group in grouped
            }
            print(f"    Processed sheet '{sheet_name}' in {time.time() - t_proc:.2f} seconds")
        else:
            print(f"    Skipped sheet '{sheet_name}' (missing 'punto' or 'fecha')")

    print(f"Total processing time: {time.time() - t0:.2f} seconds")
    return result

def interpolate_values_vectorized(target_dates, source_dates, source_values):
    """Fast vectorized interpolation using NumPy."""
    import pandas as pd
    import numpy as np
    
    try:
        # Convert to numpy arrays and clean data
        target_timestamps = pd.to_datetime(target_dates, format='%d-%m-%Y %H:%M:%S', dayfirst=True).values.astype(np.int64)
        
        # Convert and clean source data
        src_dt = pd.to_datetime(source_dates, format='%d-%m-%Y %H:%M:%S', dayfirst=True)
        src_values = np.array(source_values)
        valid_mask = ~pd.isna(src_dt) & ~np.isnan(src_values)
        
        # Extract valid data points
        src_timestamps = src_dt.values.astype(np.int64)[valid_mask]
        src_values = src_values[valid_mask]
        
        if len(src_timestamps) < 2:
            return {}
            
        # Sort by timestamp
        sort_idx = np.argsort(src_timestamps)
        src_timestamps = src_timestamps[sort_idx]
        src_values = src_values[sort_idx]
        
        # Filter target dates within source range
        min_ts, max_ts = src_timestamps[0], src_timestamps[-1]
        in_range = (target_timestamps >= min_ts) & (target_timestamps <= max_ts)
        valid_targets = target_timestamps[in_range]
        valid_indices = np.where(in_range)[0]
        
        # Perform interpolation in one step
        if len(valid_targets) > 0:
            interp_values = np.interp(valid_targets, src_timestamps, src_values)
            return {target_dates[i]: float(v) for i, v in zip(valid_indices, interp_values)}
            
        return {}
    except Exception as e:
        print(f"Interpolation error: {str(e)}")
        return {}

def preprocess_data_for_scatter(obs_data, sim_data):
    """Fast preprocessing using NumPy vectorization and multithreading."""
    import pandas as pd
    import numpy as np
    import time
    from concurrent.futures import ThreadPoolExecutor, as_completed
    
    scatter_data = {}
    t0_total = time.time()
    
    # Process each sheet
    for sheet_name in obs_data.keys():
        if sheet_name not in sim_data:
            print(f"Sheet {sheet_name} not found in simulation data")
            continue
            
        print(f"\nProcessing sheet: {sheet_name}")
        t0_sheet = time.time()
        scatter_data[sheet_name] = {}
        
        # Check if we have grupo and peso columns in this sheet
        has_grupo_column = False
        has_peso_column = False
        
        # Check the first well to see if it has these columns
        sample_wells = list(obs_data[sheet_name].keys())
        if sample_wells:
            sample_well_data = obs_data[sheet_name][sample_wells[0]]
            has_grupo_column = 'grupo' in sample_well_data
            has_peso_column = 'peso' in sample_well_data
            
        if has_grupo_column:
            print(f"Sheet {sheet_name} has 'grupo' column - will organize points by group")
        if has_peso_column:
            print(f"Sheet {sheet_name} has 'peso' column - will store weights for weighted RMSE")
        
        # Track all groups in this sheet for 'all wells' view
        all_groups = set()
        
        # Function to process a single well
        def process_well(well_name):
            try:
                if well_name not in sim_data[sheet_name]:
                    return None
                    
                obs_entries = obs_data[sheet_name][well_name]
                sim_entries = sim_data[sheet_name][well_name]
                model_versions = [k for k in sim_entries.keys() if k != 'fecha']
                
                # Convert observation dates and filter invalid data
                obs_dates_str = np.array(obs_entries['fecha'])
                obs_values = np.array(obs_entries['valor'])
                
                # Handle grupo information if present
                obs_groups = None
                if has_grupo_column and 'grupo' in obs_entries:
                    obs_groups = np.array(obs_entries['grupo'])
                    
                # Handle peso information if present
                obs_weights = None
                if has_peso_column and 'peso' in obs_entries:
                    obs_weights = np.array(obs_entries['peso'], dtype=float)
                
                # Create mask for valid data points (don't filter by peso here, just by valid dates/values)
                valid_mask = ~pd.isna(obs_dates_str) & ~np.isnan(obs_values)
                
                # For peso, we keep ALL points (including zero weights) but store the weights
                # Zero weights will be handled in the JavaScript RMSE calculation
                if obs_weights is not None:
                    # Only filter out NaN weights, but keep zero weights
                    weight_mask = ~np.isnan(obs_weights)
                    valid_mask = valid_mask & weight_mask
                
                if not valid_mask.any():
                    return None
                    
                # Apply mask to all arrays
                obs_dates_filtered = obs_dates_str[valid_mask]
                obs_values_filtered = obs_values[valid_mask]
                
                # Also filter groups and weights if present
                obs_groups_filtered = None
                obs_weights_filtered = None
                if obs_groups is not None:
                    obs_groups_filtered = obs_groups[valid_mask]
                    # Add any groups from this well to the sheet's group set
                    for group in np.unique(obs_groups_filtered):
                        if pd.notna(group):
                            all_groups.add(group)
                
                if obs_weights is not None:
                    obs_weights_filtered = obs_weights[valid_mask]
                
                # Convert to timestamps and sort
                obs_timestamps = pd.to_datetime(obs_dates_filtered, format='%d-%m-%Y %H:%M:%S', dayfirst=True).values.astype(np.int64) // 10**9
                
                # Create sort indices
                sort_idx = np.argsort(obs_timestamps)
                obs_timestamps = obs_timestamps[sort_idx]
                obs_values_filtered = obs_values_filtered[sort_idx]
                
                # Also sort groups and weights if present
                if obs_groups_filtered is not None:
                    obs_groups_filtered = obs_groups_filtered[sort_idx]
                
                if obs_weights_filtered is not None:
                    obs_weights_filtered = obs_weights_filtered[sort_idx]
                
                # Process simulation dates
                sim_dates_str = np.array(sim_entries['fecha'])
                valid_sim_mask = ~pd.isna(sim_dates_str)
                valid_sim_dates = sim_dates_str[valid_sim_mask]
                valid_indices = np.where(valid_sim_mask)[0]
                
                # Convert to timestamps
                sim_timestamps = pd.to_datetime(valid_sim_dates, format='%d-%m-%Y %H:%M:%S', dayfirst=True).values.astype(np.int64) // 10**9
                
                # Create index mapping
                sim_idx_map = dict(zip(sim_timestamps, valid_indices))
                
                # Get simulated values for each model
                sim_values = {v: np.array(sim_entries[v]) for v in model_versions if v in sim_entries}
                
                # Get timestamps within observation range
                min_obs, max_obs = obs_timestamps[0], obs_timestamps[-1]
                in_range = (sim_timestamps >= min_obs) & (sim_timestamps <= max_obs)
                range_sim_ts = sim_timestamps[in_range]
                
                if len(range_sim_ts) == 0:
                    return None
                
                # Get interpolated observation values for all simulation timestamps
                interp_obs = np.interp(range_sim_ts, obs_timestamps, obs_values_filtered)
                
                # Interpolate weights if available
                interp_weights = None
                if obs_weights_filtered is not None:
                    # Use linear interpolation for weights as well
                    interp_weights = np.interp(range_sim_ts, obs_timestamps, obs_weights_filtered)
                
                # For points with grupos, we need to interpolate the grupo as well
                # Use nearest interpolation for categorical data like grupos
                interp_groups = None
                if obs_groups_filtered is not None:
                    # Convert groups to numerical values for interpolation
                    # We'll use indices first, then map back to original grupo values
                    unique_groups = np.unique(obs_groups_filtered)
                    group_to_idx = {group: i for i, group in enumerate(unique_groups)}
                    idx_to_group = {i: group for group, i in group_to_idx.items()}
                    
                    # Convert to numerical values
                    group_indices = np.array([group_to_idx[g] for g in obs_groups_filtered])
                    
                    # Use nearest neighbor interpolation for categorical data
                    interp_group_indices = []
                    for sim_ts in range_sim_ts:
                        # Find nearest observation point
                        nearest_idx = np.abs(obs_timestamps - sim_ts).argmin()
                        interp_group_indices.append(group_indices[nearest_idx])
                    
                    # Convert back to original grupo values
                    interp_groups = np.array([idx_to_group[idx] for idx in interp_group_indices])
                
                # Initialize result
                result = {
                    'dates': [],
                    'observed': [],
                    'simulated': {v: [] for v in model_versions}
                }
                
                # Add grupo data if available
                if interp_groups is not None:
                    result['grupos'] = []
                    
                # Add peso data if available
                if interp_weights is not None:
                    result['pesos'] = []
                
                # Build result data
                for i, sim_ts in enumerate(range_sim_ts):
                    orig_idx = sim_idx_map.get(sim_ts)
                    if orig_idx is None:
                        continue
                        
                    # Check for valid simulation values
                    has_valid = False
                    for version in model_versions:
                        if (version in sim_values and 
                            orig_idx < len(sim_values[version]) and 
                            not np.isnan(sim_values[version][orig_idx])):
                            has_valid = True
                            break
                            
                    if not has_valid:
                        continue
                        
                    # Add data point
                    date_str = pd.Timestamp(sim_ts * 10**9).strftime('%d-%m-%Y %H:%M:%S')
                    result['dates'].append(date_str)
                    result['observed'].append(float(interp_obs[i]))
                    
                    # Add grupo if we have grupo data
                    if interp_groups is not None:
                        result['grupos'].append(str(interp_groups[i]))
                    
                    # Add peso if we have peso data
                    if interp_weights is not None:
                        result['pesos'].append(float(interp_weights[i]))
                    
                    for version in model_versions:
                        if (version in sim_values and 
                            orig_idx < len(sim_values[version]) and 
                            not np.isnan(sim_values[version][orig_idx])):
                            result['simulated'][version].append(float(sim_values[version][orig_idx]))
                        else:
                            result['simulated'][version].append(None)
                
                if not result['dates']:
                    return None
                    
                # Add metadata about this well
                result['metadata'] = {
                    'has_grupo_data': interp_groups is not None,
                    'has_peso_data': interp_weights is not None
                }
                
                return result
                
            except Exception as e:
                print(f"Error processing well {well_name}: {str(e)}")
                return None
        
        # Process wells in parallel
        well_count = 0
        well_names = list(obs_data[sheet_name].keys())
        
        with ThreadPoolExecutor(max_workers=min(32, len(well_names))) as executor:
            futures = {executor.submit(process_well, well): well for well in well_names}
            for future in as_completed(futures):
                well = futures[future]
                result = future.result()
                if result is not None:
                    scatter_data[sheet_name][well] = result
                    well_count += 1
        
        # Store sheet-level metadata
        scatter_data[sheet_name]['_metadata'] = {
            'has_grupo_data': has_grupo_column,
            'has_peso_data': has_peso_column,
            'grupos': sorted(list(all_groups)) if all_groups else []
        }
        
        elapsed = time.time() - t0_sheet
        print(f"Sheet {sheet_name}: processed {well_count} wells in {elapsed:.2f} seconds")
        
        if has_grupo_column:
            print(f"Grupos found in sheet {sheet_name}: {', '.join(str(g) for g in sorted(all_groups))}")
    
    print(f"Total processing time: {time.time() - t0_total:.2f} seconds")
    return scatter_data

def read_chart_style_data():
    """Read ChartStyle.csv file and convert to a dictionary."""
    chart_style_path = os.path.join("Database/ChartStyle.csv")
    chart_style_data = []

    try:
        if os.path.exists(chart_style_path):
            # Read the CSV file
            df = pd.read_csv(chart_style_path)
            print(f"Found ChartStyle.csv with {len(df)} entries")

            # Convert to a list of dictionaries
            for _, row in df.iterrows():
                entry = row.to_dict()
                
                # Ensure numeric values are properly formatted
                for field in ['min_y', 'max_y', 'delta_main_x', 'delta_sec_x', 'delta_main_y', 'delta_sec_y']:
                    if field in entry and pd.notna(entry[field]):
                        entry[field] = float(entry[field])
                
                # For dates, keep them as strings in the required format (DD-MM-YYYY)
                # JavaScript will parse them on the client side
                chart_style_data.append(entry)
                
            print(f"Successfully processed {len(chart_style_data)} chart style settings")
        else:
            print("ChartStyle.csv not found, chart style settings will not be available")
    except Exception as e:
        print(f"Error reading ChartStyle.csv: {str(e)}")
    
    return chart_style_data

# Load and transform data
obs_data = {}
sim_data = {}

obs_path = os.path.join("Database", "Observados.xlsx")
sim_path = os.path.join("Database", "Resultados.xlsx")

try:
    if os.path.exists(obs_path):
        obs_data = excel_to_dict(obs_path)
        print(f"Loaded observed data with {len(obs_data)} sheets")
    else:
        print("Warning: Observados.xlsx not found, proceeding without observed data")
except Exception as e:
    print(f"Error loading observed data: {str(e)}")
    
try:
    if os.path.exists(sim_path):
        sim_data = excel_to_dict(sim_path)
        print(f"Loaded simulation data with {len(sim_data)} sheets")
    else:
        print("Warning: Resultados.xlsx not found, proceeding without simulation data")
except Exception as e:
    print(f"Error loading simulation data: {str(e)}")

# Preprocess data for scatter plots only if both data sources are available
scatter_data = {}
if obs_data and sim_data:
    try:
        scatter_data = preprocess_data_for_scatter(obs_data, sim_data)
    except Exception as e:
        print(f"Error preprocessing scatter data: {str(e)}")

# Check for shapes folder and load shape files
shapes_data = {}
shapes_folder = os.path.join("shapes")
if os.path.exists(shapes_folder):
    print(f"Found shapes folder at: {shapes_folder}")
    for shape_file in os.listdir(shapes_folder):
        if shape_file.endswith(('.shp', '.geojson')):
            try:
                shape_path = os.path.join(shapes_folder, shape_file)
                print(f"Loading shape file: {shape_path}")
                gdf = gpd.read_file(shape_path)
                # Convert to GeoJSON with proper CRS
                if gdf.crs is None:
                    print(f"Warning: No CRS found for {shape_file}, assuming EPSG:32719")
                    gdf.set_crs("EPSG:32719", inplace=True)
                # Transform to WGS84 (EPSG:4326) for web mapping
                gdf = gdf.to_crs("EPSG:4326")
                shapes_data[os.path.splitext(shape_file)[0]] = json.loads(gdf.to_json())
                print(f"Successfully loaded shape file: {shape_file}")
            except Exception as e:
                print(f"Error loading shape file {shape_file}: {str(e)}")
else:
    print(f"Shapes folder not found at: {shapes_folder}")

print(f"Loaded {len(shapes_data)} shape files")

# Load additional annotation data if present
additional_data_path = os.path.join("Database", "AdditionalData.csv")
additional_data = {}

if os.path.exists(additional_data_path):
    add_df = pd.read_csv(additional_data_path, dtype=str)

    # Try to parse 'valor' as date (NaT if it fails)
    date_vals = pd.to_datetime(add_df["valor"], errors='coerce', dayfirst=True)

    # If date parsed correctly, format it; else, try float
    add_df["valor_parsed"] = np.where(
        date_vals.notna(),
        date_vals.dt.strftime('%d-%m-%Y %H:%M:%S'),
        pd.to_numeric(add_df["valor"], errors='coerce')
    )

    # Group and structure the additional data
    for (tipo, punto), group in add_df.groupby(['tipo', 'punto']):
        additional_data.setdefault(tipo, {})[punto] = {
            "orientacion": group["orientacion"].tolist(),
            "valor": group["valor_parsed"].tolist(),
            "estilo": group["estilo"].tolist(),
            "color": group["color"].tolist(),
            "label": group["label"].tolist()
        }

    print(f"Loaded AdditionalData.csv with {len(add_df)} entries.")
else:
    print("No AdditionalData.csv file found.")
        
# Get available model versions from sim_data
sim_versions = []
if sim_data:
    for sheet in sim_data.values():
        for point_data in sheet.values():
            for key_point in point_data.keys():
                if key_point != "fecha" and key_point not in sim_versions:
                    sim_versions.append(key_point)

# Create a mapping of points to their available sheets from both data sources
point_sheets = {}
for data_source in [obs_data, sim_data]:
    for sheet_name, sheet_data in data_source.items():
        for point in sheet_data.keys():
            if point not in point_sheets:
                point_sheets[point] = []
            if sheet_name not in point_sheets[point]:
                point_sheets[point].append(sheet_name)

point_data = pd.read_csv(os.path.join("Database", "PointData.csv"), dtype={'este': 'float64', 'norte': 'float64'})

# Transform coordinates
transformer = create_transformer()
point_data['lon'], point_data['lat'] = transformer.transform(point_data['este'], point_data['norte'])

color_palette = plt.colormaps['tab10']
tipo_colors = {
    tipo: f"rgb({int(color_palette(idx % 10)[0] * 255)}, {int(color_palette(idx % 10)[1] * 255)}, {int(color_palette(idx % 10)[2] * 255)})"
    for idx, tipo in enumerate(point_data["tipo"].dropna().unique())
}

tipo_colors.setdefault("Unknown", "rgb(128,128,128)")  # Default color for unknown types

# Load chart style settings from CSV
chart_style_data = read_chart_style_data()

# Load Habilitacion data if the file exists
habilitacion_data = {}
habilitacion_path = os.path.join("Database", "Habilitacion.xlsx")
uh_style_colors = {}
hab_real_data = {}  # New: store Hab_Real data separately

if os.path.exists(habilitacion_path):
    try:
        habil_xls = pd.read_excel(habilitacion_path, sheet_name=None, engine='calamine')
        print(f"📊 Found Habilitacion.xlsx with sheets: {list(habil_xls.keys())}")
        
        # Leer hoja Estilo si existe
        if 'Estilo' in habil_xls:
            estilo_df = habil_xls['Estilo']
            print(f"📊 Found 'Estilo' sheet with columns: {estilo_df.columns.tolist()}")
            print(f"📊 Estilo sheet shape: {estilo_df.shape}")
            
            if 'UH' in estilo_df.columns and 'color' in estilo_df.columns:
                # Show first few rows for debugging
                print("📊 Estilo sheet preview:")
                print(estilo_df[['UH', 'color']].head(10))
                
                # Clean data and create mapping
                estilo_clean = estilo_df.dropna(subset=['UH', 'color'])
                uh_style_colors = dict(zip(estilo_clean['UH'].astype(str), estilo_clean['color'].astype(str)))
                
                print(f"📊 Loaded {len(uh_style_colors)} UH colors from Estilo sheet:")
                for uh, color in list(uh_style_colors.items())[:10]:  # Show first 10
                    print(f"   '{uh}' -> '{color}'")
                if len(uh_style_colors) > 10:
                    print(f"   ... and {len(uh_style_colors) - 10} more")
            else:
                print("⚠️ Warning: 'Estilo' sheet found but missing 'UH' or 'color' columns.")
                print(f"   Available columns: {estilo_df.columns.tolist()}")
        else:
            print("📊 No 'Estilo' sheet found in Habilitacion.xlsx")
        
        # Leer hoja Hab_Real si existe (para las cribas)
        if 'Hab_Real' in habil_xls:
            hab_real_df = habil_xls['Hab_Real']
            print(f"📊 Found 'Hab_Real' sheet with columns: {hab_real_df.columns.tolist()}")
            print(f"📊 Hab_Real sheet shape: {hab_real_df.shape}")
            
            if 'punto' in hab_real_df.columns and 'Inicio' in hab_real_df.columns and 'Fin' in hab_real_df.columns:
                # Group by point (well)
                grouped_hab_real = hab_real_df.groupby('punto')
                
                for punto, group in grouped_hab_real:
                    # Sort by Inicio (depth) in descending order (surface to depth)
                    group_sorted = group.sort_values('Inicio', ascending=False)
                    hab_real_data[punto] = {
                        'Inicio': group_sorted['Inicio'].tolist(),
                        'Fin': group_sorted['Fin'].tolist()
                    }
                
                print(f"📊 Loaded Hab_Real (screen) data for {len(hab_real_data)} wells")
                
                # Show sample data
                sample_wells = list(hab_real_data.keys())[:3]
                for well in sample_wells:
                    print(f"   {well}: {len(hab_real_data[well]['Inicio'])} screen intervals")
            else:
                print("⚠️ Warning: 'Hab_Real' sheet found but missing required columns (punto, Inicio, Fin).")
                print(f"   Available columns: {hab_real_df.columns.tolist()}")
        else:
            print("📊 No 'Hab_Real' sheet found in Habilitacion.xlsx (optional)")
        
        for sheet_name in ['Geo_Numerica', 'Geo_Real']:
            if sheet_name in habil_xls:
                df = habil_xls[sheet_name]
                print(f"📊 Processing Habilitacion sheet: {sheet_name}")
                
                # Show sample UH values for debugging
                if 'UH' in df.columns:
                    unique_uhs = df['UH'].unique()
                    print(f"📊 Sample UH values from {sheet_name} (first 10): {unique_uhs[:10].tolist()}")
                    print(f"📊 Total unique UH values in {sheet_name}: {len(unique_uhs)}")
                
                # Group by point (well)
                grouped = df.groupby('punto')
                habilitacion_data[sheet_name] = {}
                
                for punto, group in grouped:
                    # Sort by Inicio (depth) in descending order (surface to depth)
                    group_sorted = group.sort_values('Inicio', ascending=False)
                    habilitacion_data[sheet_name][punto] = {
                        'UH': group_sorted['UH'].tolist(),
                        'Inicio': group_sorted['Inicio'].tolist(),
                        'Fin': group_sorted['Fin'].tolist()
                    }
                
                print(f"📊 Loaded {len(habilitacion_data[sheet_name])} wells from {sheet_name}")
        
        print(f"📊 Successfully loaded Habilitacion data with {len(habilitacion_data)} sheets")
    except Exception as e:
        print(f"❌ Error loading Habilitacion data: {str(e)}")
else:
    print("📊 Habilitacion.xlsx not found, Habilitacion tab will not be available")

# Function to read JavaScript files and embed them in the HTML
def read_js_file(file_name):
    path = os.path.join("pages", file_name)  # Adjust if needed
    if os.path.exists(path):
        with open(path, "r", encoding="utf-8") as f:
            return f"<script>\n{f.read()}\n</script>\n"
    return ""

# Read all JavaScript files into variables
utility_functions_js = read_js_file("UtilityFunctions.js")
tab_manager_js = read_js_file("TabManager.js")
map_structure_js = read_js_file("Map_structure.js")
generate_chart_js = read_js_file("GenerateChart.js")
obs_vs_sim_charts_js = read_js_file("ObsVsSimCharts.js")
scatter_plot_charts_js = read_js_file("ScatterPlotCharts.js")
habilitacion_charts_js = read_js_file("HabilitacionCharts.js")
pdf_export_js = read_js_file("PDFExport.js")

# HTML template with inline scripts
html_template = f"""
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <title>Well Data Visualization</title>
    
    <!-- Tailwind CSS -->
    <script src="https://cdn.tailwindcss.com"></script>
    <!-- JSZip library -->
    <script src="https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js"></script>
    <!-- jsPDF for PDF generation -->
    <script src="https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js"></script>
    <!-- Leaflet -->
    <link rel="stylesheet" href="https://unpkg.com/leaflet/dist/leaflet.css" />
    
    <style>
        /* Base responsive layout */
        #left-panel {{
            height: 100vh;
            display: flex;
            flex-direction: column;
        }}
        
        #charts-wrapper {{
            flex: 1;
            overflow-y: auto;
            padding-right: 8px;
        }}
        
        .chart-container {{
            margin-bottom: 6px;
            min-height: 160px;
        }}
        
        /* Habilitacion tab specific styles */
        .hab-controls select {{
            transition: all 0.2s ease;
        }}
        
        .hab-controls select:hover {{
            border-color: #3b82f6;
            box-shadow: 0 0 0 1px rgba(59, 130, 246, 0.1);
        }}
        
        .hab-controls select:focus {{
            border-color: #3b82f6;
            box-shadow: 0 0 0 3px rgba(59, 130, 246, 0.1);
        }}
        
        .tab-button {{
            padding: 8px 16px;
            cursor: pointer;
            border-bottom: 2px solid transparent;
            transition: all 0.3s ease;
        }}
        
        .tab-button.active {{
            background-color: #e5e7eb;
            border-bottom: 2px solid #4f46e5;
            font-weight: 600;
        }}
        
        #map-container {{
            position: relative;
            height: 100vh;
        }}
        
        #map {{
            height: 100%;
            width: 100%;
        }}
        
        .leaflet-control-container .leaflet-top.leaflet-left {{
            z-index: 1000;
        }}
        
        .leaflet-control-container .leaflet-top.leaflet-right {{
            z-index: 1000;
        }}
        
        .tab-container-wrapper {{
            display: flex;
            justify-content: space-between;
            align-items: center;
            border-bottom: 1px solid #e5e7eb;
            margin-bottom: 0.5rem;
            padding-bottom: 0.25rem;
        }}
        
        #tab-content {{
            flex: 1;
            overflow-y: auto;
            height: calc(100vh - 90px);
        }}
        
        #export-button {{
            background-color: #4f46e5;
            color: white;
            padding: 0.5rem 1rem;
            border-radius: 0.375rem;
            font-weight: 600;
            transition: background-color 0.2s;
            height: fit-content;
            min-width: 150px;
            display: flex;
            align-items: center;
            justify-content: center;
            gap: 0.5rem;
        }}
        
        #export-button:hover {{
            background-color: #4338ca;
        }}
        
        #export-button:disabled {{
            background-color: #9ca3af;
            cursor: not-allowed;
        }}
        
        #export-progress {{
            display: none;
            margin-left: 0.5rem;
            font-size: 0.875rem;
            color: #374151;
        }}
        
        .progress-bar {{
            width: 100%;
            height: 4px;
            background-color: #e5e7eb;
            border-radius: 2px;
            overflow: hidden;
            margin-top: 0.25rem;
        }}
        
        .progress-bar-fill {{
            height: 100%;
            background-color: #4f46e5;
            transition: width 0.2s ease;
            width: 0%;
        }}
        
        #export-status {{
            display: none;
            margin-top: 0.5rem;
            padding: 0.5rem;
            border-radius: 0.375rem;
            font-size: 0.875rem;
        }}
        
        /* PDF Modal - Force it to be on top of everything */
        #pdf-export-modal {{
            z-index: 999999 !important;
            position: fixed !important;
            top: 0 !important;
            left: 0 !important;
            right: 0 !important;
            bottom: 0 !important;
            width: 100vw !important;
            height: 100vh !important;
            pointer-events: auto !important;
        }}
        
        #pdf-export-modal.hidden {{
            display: none !important;
        }}
        
        .pdf-notification {{
            z-index: 1000000 !important;
            position: fixed !important;
        }}
        
        /* Ensure dropdowns are visible */
        #pdf-model-1, #pdf-model-2 {{
            display: block !important;
            visibility: visible !important;
            opacity: 1 !important;
            height: auto !important;
            min-height: 40px !important;
        }}

        /* Enhanced Responsive Design */
        
        /* Large laptops (1440px and up) */
        @media (min-width: 1440px) {{
            #container {{
                font-size: 14px;
            }}
            
            #left-panel {{
                width: 40% !important; /* 40% width for 40-60 split */
            }}
            
            .tab-button {{
                padding: 10px 18px;
                font-size: 14px;
            }}
            
            #pdf-export-modal .bg-white {{
                max-width: 600px;
            }}
        }}
        
        /* Standard laptops (1200px - 1439px) */
        @media (min-width: 1200px) and (max-width: 1439px) {{
            #container {{
                font-size: 13px;
            }}
            
            #left-panel {{
                width: 40% !important; /* 40% width for 40-60 split */
            }}
            
            .tab-button {{
                padding: 8px 16px;
                font-size: 13px;
            }}
            
            #pdf-export-modal .bg-white {{
                max-width: 550px;
            }}
        }}
        
        /* Medium laptops (1024px - 1199px) */
        @media (min-width: 1024px) and (max-width: 1199px) {{
            #container {{
                font-size: 12px;
            }}
            
            #left-panel {{
                width: 40% !important; /* 40% width for 40-60 split */
            }}
            
            .tab-button {{
                padding: 7px 14px;
                font-size: 12px;
            }}
            
            .chart-container {{
                min-height: 140px;
            }}
            
            #pdf-export-modal .bg-white {{
                max-width: 500px;
            }}
        }}
        
        /* Small laptops (768px - 1023px) */
        @media (min-width: 768px) and (max-width: 1023px) {{
            #container {{
                font-size: 11px;
            }}
            
            #left-panel {{
                width: 40% !important; /* 40% width for 40-60 split */
            }}
            
            .tab-button {{
                padding: 6px 12px;
                font-size: 11px;
            }}
            
            .tab-button .tab-text {{
                display: none; /* Hide text on smaller screens */
            }}
            
            .tab-icon {{
                width: 18px;
                height: 18px;
            }}
            
            .chart-container {{
                min-height: 120px;
            }}
            
            #pdf-export-modal .bg-white {{
                max-width: 450px;
                margin: 1rem;
            }}
            
            /* Adjust button sizes */
            #export-pdf-button, #help-button {{
                padding: 6px 10px;
                font-size: 11px;
            }}
            
            #export-pdf-button svg,
            #help-button svg {{
                width: 16px;
                height: 16px;
            }}
        }}
        
        /* Very small screens (max 767px) - Mobile */
        @media (max-width: 767px) {{
            #container {{
                flex-direction: column;
                font-size: 10px;
            }}
            
            #left-panel {{
                width: 100% !important;
                height: 50vh;
                border-right: none;
                border-bottom: 1px solid #e5e7eb;
            }}
            
            #map-container {{
                height: 50vh;
            }}
            
            .tab-button {{
                padding: 8px 10px;
                font-size: 10px;
            }}
            
            .tab-button .tab-text {{
                display: none;
            }}
            
            .tab-icon {{
                width: 16px;
                height: 16px;
            }}
            
            .chart-container {{
                min-height: 100px;
            }}
            
            #pdf-export-modal .bg-white {{
                max-width: 95%;
                margin: 0.5rem;
                max-height: 95vh;
            }}
            
            /* Stack buttons vertically on mobile */
            .tab-container-wrapper {{
                flex-direction: column;
                gap: 8px;
            }}
            
            #tab-container {{
                width: 100%;
                justify-content: center;
            }}
            
            /* Adjust legend position */
            .absolute.top-2.right-2 {{
                position: relative !important;
                top: auto !important;
                right: auto !important;
                margin-bottom: 1rem;
            }}
        }}
        
        /* Header/Legend responsive positioning */
        @media (max-width: 1199px) {{
            .absolute.top-2.right-2 {{
                top: 0.5rem !important;
                right: 0.5rem !important;
                font-size: 11px;
            }}
        }}
        
        @media (max-width: 1023px) {{
            .absolute.top-2.right-2 {{
                top: 0.25rem !important;
                right: 0.25rem !important;
                font-size: 10px;
                padding: 0.5rem !important;
            }}
        }}
        
        @media (max-width: 767px) {{
            .absolute.top-2.right-2 {{
                position: relative !important;
                top: auto !important;
                right: auto !important;
                margin-bottom: 1rem;
                font-size: 10px;
            }}
        }}
        
        /* Improve modal responsiveness */
        #pdf-export-modal .p-6 {{
            padding: 1rem;
        }}
        
        @media (min-width: 1024px) {{
            #pdf-export-modal .p-6 {{
                padding: 1.5rem;
            }}
        }}
        
        /* Responsive text scaling */
        .text-sm {{
            font-size: max(11px, 0.875rem);
        }}
        
        .text-xs {{
            font-size: max(10px, 0.75rem);
        }}
        
        /* Ensure buttons remain accessible */
        button, select, input {{
            min-height: 32px;
            touch-action: manipulation;
        }}
        
        @media (max-width: 1023px) {{
            button, select, input {{
                min-height: 36px; /* Slightly larger for smaller screens */
            }}
        }}
        
        /* Map controls responsive styling */
        .leaflet-control {{
            font-size: 12px;
            max-width: none !important;
            white-space: nowrap;
        }}
        
        @media (max-width: 1199px) {{
            .leaflet-control {{
                font-size: 11px;
            }}
            
            .leaflet-control input[type="checkbox"] {{
                width: 12px !important;
                height: 12px !important;
            }}
            
            .legend-container, .shapes-container {{
                max-width: 180px;
                word-wrap: break-word;
            }}
        }}
        
        @media (max-width: 1023px) {{
            .leaflet-control {{
                font-size: 10px;
            }}
            
            .leaflet-control .p-2 {{
                padding: 0.375rem !important;
            }}
            
            .legend-container, .shapes-container {{
                max-width: 150px;
            }}
        }}
        
        @media (max-width: 767px) {{
            .leaflet-control {{
                font-size: 9px;
            }}
            
            .leaflet-control .p-3 {{
                padding: 0.25rem !important;
            }}
        }}
    </style>
</head>
<body class="m-0 font-sans">

<div id="container" class="flex h-screen">
    <div id="left-panel" class="w-2/5 p-3 border-r border-gray-300 bg-gray-100">
        <!-- Tab and Export Button Container -->
        <div class="tab-container-wrapper">
            <div id="tab-container" class="flex">
                <!-- Tabs will be created by JavaScript -->
            </div>
            <div class="flex items-center gap-2">
                <button id="export-pdf-button" class="bg-green-600 hover:bg-green-700 text-white px-3 py-2 rounded-lg font-medium transition-colors duration-200 flex items-center gap-2" title="Exportar PDF con pozos seleccionados">
                    <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"></path>
                    </svg>
                    PDF
                </button>
                <button id="help-button" class="text-blue-600 hover:text-blue-800 transition-colors duration-200 p-2 rounded-full hover:bg-blue-50" title="Ayuda y Guía del Visualizador">
                    <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"></path>
                    </svg>
                </button>
            </div>
        </div>
        
        <!-- Tab content container -->
        <div id="tab-content">
            <!-- Content will be loaded by the active tab's JS file -->
        </div>
    </div>

    <!-- Map Section -->
    <div id="map-container" class="flex-grow">
        <div id="map" class="h-full"></div>
    </div>

    <!-- Legend -->
    <div class="absolute top-2 right-2 bg-white p-3 border border-gray-300 shadow-lg z-50" id="legend">
        <!-- Legend items added dynamically -->
    </div>
</div>

<!-- PDF Export Modal -->
<div id="pdf-export-modal" class="fixed inset-0 bg-black bg-opacity-50 hidden" style="z-index: 999999; position: fixed !important; top: 0 !important; left: 0 !important; width: 100vw !important; height: 100vh !important;">
    <div class="flex items-center justify-center min-h-screen p-4" style="position: relative; z-index: 1000000;">
        <div class="bg-white rounded-lg shadow-xl max-w-md w-full max-h-screen overflow-y-auto" style="position: relative; z-index: 1000001; max-height: 90vh;">
            <div class="p-6">
                <div class="flex justify-between items-center mb-4">
                    <h3 class="text-lg font-semibold text-gray-900">Exportar PDF</h3>
                    <button id="close-pdf-modal" class="text-gray-400 hover:text-gray-600">
                        <svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"></path>
                        </svg>
                    </button>
                </div>
                
                <form id="pdf-export-form">
                    <!-- Sheet Selection -->
                    <div class="mb-4">
                        <label class="block text-sm font-medium text-gray-700 mb-2">Hojas de datos:</label>
                        <div class="max-h-32 overflow-y-auto border border-gray-200 rounded-md p-2 bg-white">
                            <div id="pdf-sheets-checklist" class="space-y-1">
                                <!-- Sheet checkboxes will be populated here -->
                            </div>
                        </div>
                        <div class="flex mt-2 gap-2">
                            <button type="button" id="select-all-sheets" class="text-xs text-blue-600 hover:text-blue-800">Seleccionar todas</button>
                            <button type="button" id="select-none-sheets" class="text-xs text-blue-600 hover:text-blue-800">Deseleccionar todas</button>
                        </div>
                    </div>
                    
                    <!-- Model Selection -->
                    <div class="mb-4">
                        <label class="block text-sm font-medium text-gray-700 mb-2">Modelo de Simulación:</label>
                        <select id="pdf-model-1" class="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500">
                            <option value="">Seleccionar modelo...</option>
                        </select>
                    </div>
                    
                    <!-- Well Selection -->
                    <div class="mb-4">
                        <label class="block text-sm font-medium text-gray-700 mb-2">Pozos a exportar:</label>
                        
                        <!-- Well selection tabs -->
                        <div class="flex mb-2 border-b">
                            <button type="button" id="use-obsvsim-wells" class="px-3 py-1 text-sm border-b-2 border-blue-500 text-blue-600 bg-blue-50">
                                Usar selección ObsVsSimCharts
                            </button>
                            <button type="button" id="manual-well-selection" class="px-3 py-1 text-sm text-gray-500 hover:text-gray-700">
                                Selección manual
                            </button>
                        </div>
                        
                        <!-- ObsVsSimCharts wells display -->
                        <div id="obsvsim-wells-section">
                            <div class="max-h-32 overflow-y-auto border border-gray-200 rounded-md p-2 bg-gray-50">
                                <div id="selected-wells-list" class="text-sm text-gray-600">
                                    <!-- Wells from ObsVsSimCharts selection will be shown here -->
                                </div>
                            </div>
                            <p class="text-xs text-gray-500 mt-1">Los pozos seleccionados en "Observado vs Simulado" serán exportados</p>
                        </div>
                        
                        <!-- Manual well selection -->
                        <div id="manual-wells-section" class="hidden">
                            <div class="max-h-32 overflow-y-auto border border-gray-200 rounded-md p-2 bg-white">
                                <div id="pdf-wells-checklist" class="space-y-1">
                                    <!-- Well checkboxes will be populated here -->
                                </div>
                            </div>
                            <div class="flex mt-2 gap-2">
                                <button type="button" id="select-all-wells" class="text-xs text-blue-600 hover:text-blue-800">Todos los puntos</button>
                                <button type="button" id="select-none-wells" class="text-xs text-blue-600 hover:text-blue-800">Ninguno</button>
                            </div>
                            <p class="text-xs text-gray-500 mt-1">Selecciona pozos manualmente para exportar</p>
                        </div>
                    </div>
                    
                    <!-- Export Options -->
                    <div class="mb-6">
                        <label class="block text-sm font-medium text-gray-700 mb-2">Opciones:</label>
                        <div class="space-y-2">
                            <label class="flex items-center">
                                <input type="checkbox" id="include-scatter-plots" checked class="rounded border-gray-300 text-blue-600 focus:ring-blue-500">
                                <span class="ml-2 text-sm text-gray-700">Incluir gráficos de dispersión</span>
                            </label>
                            <label class="flex items-center">
                                <input type="checkbox" id="include-time-series" checked class="rounded border-gray-300 text-blue-600 focus:ring-blue-500">
                                <span class="ml-2 text-sm text-gray-700">Incluir series de tiempo</span>
                            </label>
                            <label class="flex items-center">
                                <input type="checkbox" id="include-statistics" checked class="rounded border-gray-300 text-blue-600 focus:ring-blue-500">
                                <span class="ml-2 text-sm text-gray-700">Incluir tabla de estadísticas</span>
                            </label>
                        </div>
                    </div>
                    
                    <!-- Progress Bar (Hidden by default) -->
                    <div id="pdf-progress-container" class="mb-4 hidden">
                        <div class="flex justify-between text-sm text-gray-600 mb-1">
                            <span id="pdf-progress-text">Preparando exportación...</span>
                            <span id="pdf-progress-percent">0%</span>
                        </div>
                        <div class="w-full bg-gray-200 rounded-full h-2">
                            <div id="pdf-progress-bar" class="bg-green-600 h-2 rounded-full transition-all duration-300" style="width: 0%"></div>
                        </div>
                    </div>
                    
                    <!-- Action Buttons -->
                    <div class="flex space-x-3">
                        <button type="button" id="cancel-pdf-export" class="flex-1 px-4 py-2 border border-gray-300 rounded-md text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-blue-500">
                            Cancelar
                        </button>
                        <button type="submit" id="generate-pdf-btn" class="flex-1 px-4 py-2 bg-green-600 text-white rounded-md text-sm font-medium hover:bg-green-700 focus:outline-none focus:ring-2 focus:ring-green-500 disabled:opacity-50 disabled:cursor-not-allowed">
                            Generar PDF
                        </button>
                    </div>
                </form>
            </div>
        </div>
    </div>
</div>

<!-- External Scripts -->
<script src="https://unpkg.com/leaflet/dist/leaflet.js"></script>
<script src="https://cdn.plot.ly/plotly-2.27.0.min.js"></script>

<script>
    // Pass processed data to JavaScript
    const centerLat   = {point_data["lat"].mean()};
    const centerLon   = {point_data["lon"].mean()};
    const wells       = {json.dumps(point_data.to_dict(orient='records'), ensure_ascii=False)};
    const tipoColors  = {json.dumps(tipo_colors, ensure_ascii=False)};
    const obsData     = {json.dumps(obs_data, ensure_ascii=False)};
    const simVersions = {json.dumps(list(sim_versions),ensure_ascii=False)};
    const simData     = {json.dumps(sim_data, ensure_ascii=False)};
    const additionalData = {json.dumps(additional_data, ensure_ascii=False)};
    const pointSheets = {json.dumps(point_sheets, ensure_ascii=False)};
    const shapes_data = {json.dumps(shapes_data, ensure_ascii=False)};
    const scatterData = {json.dumps(scatter_data, ensure_ascii=False)};
    const chartStyleData = {json.dumps(chart_style_data, ensure_ascii=False)};
    const habilitacionData = {json.dumps(habilitacion_data, ensure_ascii=False)};
    const uhStyleColors = {json.dumps(uh_style_colors, ensure_ascii=False)};
    const habRealData = {json.dumps(hab_real_data, ensure_ascii=False)};
</script>

<!-- Inline JavaScript from original files -->
{utility_functions_js}
{map_structure_js}
{tab_manager_js}
{generate_chart_js}
{obs_vs_sim_charts_js}
{scatter_plot_charts_js}
{habilitacion_charts_js}
{pdf_export_js}

</body>
</html>
"""
output_file_name = "WellVisualization_v2.3.html"
# Write the final HTML file
with open(output_file_name, "w", encoding="utf-8") as f:
    f.write(html_template)

print(f"Standalone HTML file generated:{output_file_name}")
