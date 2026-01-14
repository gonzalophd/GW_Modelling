
# -*- coding: utf-8 -*-
"""
Created on Mon Oct  6 10:13:42 2025

@author:Karina De Requesens
"""

import pandas as pd
from openpyxl import load_workbook
from openpyxl.utils import get_column_letter
import sys
import os

#%% --- Input de calibración ---
if len(sys.argv) > 1:
    calib_name = sys.argv[1]
else:
    calib_name = input("Ingrese el nombre de la calibración: ")

#%% --- Archivos de entrada ---
csv_files = {
    "Quimica":  "TLS_2024_v0_con_Results.csv",
    "Caudales": "TLS_2024_v0_flow_Results.csv",
    "Niveles":  "TLS_2024_v0_head_Results.csv"
}

result_path = os.path.join(os.getcwd(), 'Database', 'Resultados.xlsx')
wb = load_workbook(result_path)

#%% --- Procesamiento ---
for excel_sheet, csv_file in csv_files.items():
    print(f"\nActualizando {excel_sheet} con resultados de {csv_file}...")

    # Leer resultados del CSV
    df_csv = pd.read_csv(csv_file)

    # Hoja destino del libro (in-place)
    ws = wb[excel_sheet]

    # Obtener datos de la hoja como DataFrame
    rows = list(ws.iter_rows(values_only=True))
    if not rows:
        print(f"⚠️ Hoja '{excel_sheet}' vacía. Se omite.")
        continue

    header = list(rows[0])
    data = rows[1:]
    df_sim = pd.DataFrame(data, columns=header)

    # --- Construir la columna de resultados en df_sim (LÓGICA A) ---
    if len(df_sim) != len(df_csv):
        print(f"⚠️ Longitudes distintas entre {excel_sheet} y {csv_file}. "
              f"Se usará merge por 'Point' y 'SP'.")
        df_merged = pd.merge(
            df_sim,
            df_csv[['Point', 'SP', 'Value']],
            left_on=['punto', 'SP'],
            right_on=['Point', 'SP'],
            how='left'
        )
        df_sim[calib_name] = df_merged['Value']
    else:
        df_sim[calib_name] = df_csv['Value'].values

    # --- Escribir SOLO la nueva columna en la hoja (in-place) ---
    header = [cell.value for cell in ws[1]]  # encabezados fila 1

    # Buscar o crear la columna destino
    if calib_name in header:
        col_idx = header.index(calib_name) + 1  # 1-based
    else:
        col_idx = len(header) + 1
        ws.cell(row=1, column=col_idx, value=calib_name)

    # Validación de filas (Excel vs df_sim)
    expected_rows = ws.max_row - 1  # datos sin header
    sim_rows = len(df_sim)
    if expected_rows != sim_rows:
        print(f"⚠️ Filas en Excel ({expected_rows}) y df_sim ({sim_rows}) difieren. "
              f"Se escribirá hasta el mínimo común para evitar desalineaciones.")
    write_rows = min(expected_rows, sim_rows)

    # Escribir valores fila a fila (desde la fila 2)
    values = df_sim[calib_name].tolist()
    for i in range(write_rows):
        val = values[i]
        if pd.isna(val):
            ws.cell(row=i + 2, column=col_idx, value=None)
        else:
            try:
                ws.cell(row=i + 2, column=col_idx, value=float(val))
            except Exception:
                ws.cell(row=i + 2, column=col_idx, value=val)

    # --- Expandir Tabla(s) de la hoja para incluir la nueva columna (si existen) ---
    try:
        # openpyxl puede exponer tablas como dict (ws.tables) o lista interna (ws._tables)
        if hasattr(ws, "tables") and ws.tables:
            table_objs = list(ws.tables.values())
        else:
            table_objs = getattr(ws, "_tables", [])

        if table_objs:
            last_row = ws.max_row
            last_col = max(ws.max_column, col_idx)
            last_col_letter = get_column_letter(last_col)
            new_ref = f"A1:{last_col_letter}{last_row}"
            for tbl in table_objs:
                if getattr(tbl, "ref", None) and tbl.ref != new_ref:
                    tbl.ref = new_ref
    except Exception as e:
        print(f"⚠️ No se pudo expandir la tabla en '{excel_sheet}': {e}")

    print(f"✅ Calibración '{calib_name}' agregada correctamente a Resultados.xlsx (hoja '{excel_sheet}')")

# --- Guardar y cerrar (rápido) ---
wb.save(result_path)
wb.close()

print("\n--- Proceso completado ---")
