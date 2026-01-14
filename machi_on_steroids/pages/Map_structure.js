// Map_structure.js - Contains the map functionality for well visualization
function initializeMap(center_lat, center_lon, wells, tipo_colors) {
    const map = L.map('map', { 
        doubleClickZoom: false,
        zoomControl: true,
        attributionControl: true,
        zoomAnimation: true
    }).setView([center_lat, center_lon], 12);
    
    // Add Google Earth layer
    L.tileLayer('http://mt0.google.com/vt/lyrs=s&hl=en&x={x}&y={y}&z={z}', {
        maxZoom: 20,
        attribution: 'Google'
    }).addTo(map);
    
    // Disable automatic zooming on marker click
    map.options.zoomSnap = 0;
    map.options.zoomDelta = 0;
    
    const wellMarkers = {};
    const layerGroups = {};
    const shapeLayers = {};
    const shapeColors = {};
    const shapeLineWidths = {}; // Store line widths by shape
    const wellRMSEValues = {}; // Store RMSE values by well
    let wellRMSEMinMax = { min: 0, max: 10 }; // Store min/max RMSE for scaling
    let isRMSEMode = false; // Flag to indicate if RMSE sizing mode is active
    let rmseDisplayMode = 'color'; // Track RMSE display mode: 'color', 'size', or 'both'
    let currentVisibilityMask = {}; // Boolean mask for well visibility

    // Create visibility mask based on sheet data
    function createVisibilityMask(selectedSheet) {
        const mask = {};
        
        console.log(`🎯 [Debug] Creating visibility mask for sheet: "${selectedSheet || 'All Sheets'}"`);
        console.log(`📊 [Debug] Available pointSheets:`, pointSheets);
        
        wells.forEach(well => {
            const wellName = well.punto;
            let shouldBeVisible = false;
            
            if (pointSheets && pointSheets[wellName] && Array.isArray(pointSheets[wellName])) {
                if (!selectedSheet) {
                    // "All Sheets" - show wells that have data in any sheet
                    shouldBeVisible = pointSheets[wellName].length > 0;
                } else {
                    // Specific sheet - show only wells that have data in that sheet
                    shouldBeVisible = pointSheets[wellName].includes(selectedSheet);
                }
            }
            
            mask[wellName] = shouldBeVisible;
            console.log(`🔍 [Debug] Well "${wellName}": ${shouldBeVisible ? 'VISIBLE' : 'HIDDEN'} (sheets: [${pointSheets[wellName] ? pointSheets[wellName].join(', ') : 'none'}])`);
        });
        
        return mask;
    }

    // Apply visibility mask to markers
    function applyVisibilityMask(mask) {
        Object.entries(wellMarkers).forEach(([wellName, marker]) => {
            const well = wells.find(w => w.punto === wellName);
            if (!well) return;
            
            const shouldBeVisible = mask[wellName] || false;
            const wellTypes = marker._wellTypes || ["Unknown"];
            
            if (shouldBeVisible) {
                // Update marker icon before adding to layers (in case RMSE mode is active)
                updateMarkerIcon(wellName);
                
                // Add marker to ALL layer groups it belongs to
                wellTypes.forEach(tipo => {
                    const layerGroup = layerGroups[tipo];
                    if (layerGroup && !layerGroup.hasLayer(marker)) {
                        layerGroup.addLayer(marker);
                        console.log(`✅ [Debug] Added well "${wellName}" to layer group "${tipo}"`);
                    }
                });
            } else {
                // Remove from ALL layer groups
                wellTypes.forEach(tipo => {
                    const layerGroup = layerGroups[tipo];
                    if (layerGroup && layerGroup.hasLayer(marker)) {
                        layerGroup.removeLayer(marker);
                        console.log(`🚫 [Debug] Removed well "${wellName}" from layer group "${tipo}"`);
                    }
                });
            }
        });
    }

    // Create sheet filter control
    const sheetFilter = L.control({ position: 'topleft' });
    sheetFilter.onAdd = function () {
        const div = L.DomUtil.create('div', 'sheet-filter-container p-2 bg-white border border-gray-300 rounded shadow-md');
        
        // Create dropdown
        const select = document.createElement('select');
        select.id = 'sheet-filter';
        select.className = 'w-full p-2 border border-gray-300 rounded';
        
        // Add default option
        const defaultOption = document.createElement('option');
        defaultOption.value = '';
        defaultOption.textContent = 'All Sheets';
        select.appendChild(defaultOption);
        
        // Add sheet options - get sheets from pointSheets data
        const sheets = new Set();
        if (typeof pointSheets !== 'undefined' && pointSheets) {
            Object.values(pointSheets).forEach(sheetList => {
                if (Array.isArray(sheetList)) {
                    sheetList.forEach(sheet => sheets.add(sheet));
                }
            });
        }
        
        Array.from(sheets).sort().forEach(sheet => {
            const option = document.createElement('option');
            option.value = sheet;
            option.textContent = sheet;
            select.appendChild(option);
        });
        
        // Add event listener
        select.addEventListener('change', (e) => {
            const selectedSheet = e.target.value;
            console.log(`🗺️ [Map] Sheet filter changed to: "${selectedSheet || 'All Sheets'}"`);
            
            // Create new visibility mask and apply it
            currentVisibilityMask = createVisibilityMask(selectedSheet);
            applyVisibilityMask(currentVisibilityMask);
            
            console.log(`🗺️ [Map] Applied new visibility mask. Visible wells: ${Object.values(currentVisibilityMask).filter(v => v).length}`);
        });
        
        div.appendChild(select);
        return div;
    };
    sheetFilter.addTo(map);

    function createCustomDivIcon(well, rmseValue = null, showNames = true) {
        const defaultColor = tipo_colors[well.tipo] || tipo_colors["Unknown"];
        const label = well["punto"];
        
        // Default size and color
        let size = 18; 
        let markerColor = defaultColor;
        
        // If in RMSE mode, determine color and/or size based on RMSE value and display mode
        if (isRMSEMode) {
            // If no RMSE value, return null to hide the marker
            if (rmseValue === null) {
                return null;
            }
            
            // Get range for better normalization
            const range = wellRMSEMinMax.max - wellRMSEMinMax.min;
            // Add a small buffer to prevent division by zero and improve visualization
            const safeRange = Math.max(0.1, range);
            
            // Normalize RMSE on a 0-1 scale based on the actual range
            const normalizedRMSE = range > 0 ? 
                (rmseValue - wellRMSEMinMax.min) / safeRange : 0.5;
            
            // Apply color changes if mode includes color
            if (rmseDisplayMode === 'color' || rmseDisplayMode === 'both') {
                // Create RGB color: blend from blue (0,0,255) to red (255,0,0)
                const r = Math.round(255 * normalizedRMSE);
                const b = Math.round(255 * (1 - normalizedRMSE));
                markerColor = `rgb(${r}, 0, ${b})`;
            }
            
            // Apply size changes if mode includes size
            if (rmseDisplayMode === 'size' || rmseDisplayMode === 'both') {
                // Size range: 12px (best RMSE) to 28px (worst RMSE)
                const minSize = 12;
                const maxSize = 28;
                size = Math.round(minSize + (maxSize - minSize) * normalizedRMSE);
            }
        }
        
        return L.divIcon({
            className: 'custom-well-icon',
            html: `
                ${showNames ? `<div style="
                    text-align: center;
                    white-space: nowrap;
                    color: black;
                    font-size: 12px;
                    font-family: Arial, sans-serif;
                    text-shadow: 
                        -1px -1px 2px white,
                        1px -1px 2px white,
                        -1px 1px 2px white,
                        1px 1px 2px white;
                    font-weight: bold;
                    margin-bottom: 2px;">${label}</div>` : ''}
                <div style="
                    width: ${size}px;
                    height: ${size}px;
                    background-color: ${markerColor};
                    border: 1px solid black;
                    border-radius: 50%;
                    margin: 0 auto;
                    box-shadow: 0 0 4px rgba(0, 0, 0, 0.5);"></div>
                ${isRMSEMode && rmseValue !== null ? `
                <div style="
                    text-align: center;
                    white-space: nowrap;
                    color: black;
                    font-size: 10px;
                    font-family: Arial, sans-serif;
                    text-shadow: 
                        -1px -1px 2px white,
                        1px -1px 2px white,
                        -1px 1px 2px white,
                        1px 1px 2px white;
                    margin-top: 2px;">${rmseValue.toFixed(2)}</div>` : ''}
            `,
            iconSize: [size + 20, size + 20], // Make icon size match the marker size plus label
            iconAnchor: [(size + 20) / 2, (size + 20) / 2 + 10] // Center horizontally, adjust vertically
        });
    }

    // Create markers and layer groups
    console.log(`🗺️ [Debug] Creating markers for ${wells.length} wells`);
    
    // First, log all unique well types to see if there are issues with spaces
    const wellTypes = new Set();
    const wellTypesMapping = {}; // Map well to its types array
    
    wells.forEach(well => {
        const tipoString = well["tipo"] || "Unknown";
        // Split by comma and clean up each type
        const tipos = tipoString.split(',').map(t => t.trim()).filter(t => t.length > 0);
        
        wellTypesMapping[well["punto"]] = tipos;
        tipos.forEach(tipo => wellTypes.add(tipo));
    });
    
    console.log(`🏷️ [Debug] Available well types: [${Array.from(wellTypes).map(t => `"${t}"`).join(', ')}]`);
    console.log(`🏷️ [Debug] Wells with multiple types:`, Object.entries(wellTypesMapping).filter(([well, types]) => types.length > 1));
    
    // Create layer groups for all unique types
    wellTypes.forEach(tipo => {
        if (!layerGroups[tipo]) {
            layerGroups[tipo] = L.layerGroup();
            console.log(`📊 [Debug] Created layer group for type: "${tipo}"`);
        }
    });
    
    // Create markers and store them (but don't add to layer groups yet)
    wells.forEach(well => {
        const marker = L.marker([well["lat"], well["lon"]], {  
            icon: createCustomDivIcon(well)
        }).bindPopup(`
            <div style="font-family: Arial, sans-serif;">
                <b>${well["punto"]}</b><br>
                ${Object.entries(well)
                    .filter(([key]) => key !== "punto" && key !== "lat" && key !== "lon")
                    .map(([key, value]) => `${key}: ${value}`)
                    .join('<br>')}
                ${wellRMSEValues[well["punto"]] ? `<br><b>RMSE: ${wellRMSEValues[well["punto"]].toFixed(3)}</b>` : ''}
            </div>
        `); 
        
        // Store the marker and its types
        wellMarkers[well["punto"]] = marker;
        // Store which types this well belongs to for later reference
        marker._wellTypes = wellTypesMapping[well["punto"]];
    });

    // Create initial visibility mask and apply it
    currentVisibilityMask = createVisibilityMask(''); // Start with "All Sheets"
    applyVisibilityMask(currentVisibilityMask);

    // Add all layer groups to map initially
    Object.values(layerGroups).forEach(layer => layer.addTo(map));

    // Add name visibility toggle control
    const nameToggle = L.control({ position: 'topleft' });
    nameToggle.onAdd = function () {
        const div = L.DomUtil.create('div', 'name-toggle-container p-2 bg-white border border-gray-300 rounded shadow-md mt-2');
        const checkbox = document.createElement('input');
        checkbox.type = 'checkbox';
        checkbox.id = 'well-names-toggle';
        checkbox.checked = true;
        checkbox.className = 'mr-2';
        checkbox.style.width = '14px';
        checkbox.style.height = '14px';
        checkbox.style.marginTop = '1px';
        
        const label = document.createElement('label');
        label.htmlFor = 'well-names-toggle';
        label.textContent = 'Show Well Names';
        label.className = 'text-sm';
        label.style.display = 'flex';
        label.style.alignItems = 'center';
        
        div.appendChild(checkbox);
        div.appendChild(label);
        
        checkbox.addEventListener('change', (e) => {
            const showNames = e.target.checked;
            
            // Update all markers with new name visibility
            Object.entries(wellMarkers).forEach(([wellName, marker]) => {
                const well = wells.find(w => w.punto === wellName);
                if (!well) return;
                
                // Check if this well should be visible based on current visibility mask
                const shouldBeVisible = currentVisibilityMask[wellName] || false;
                
                if (shouldBeVisible) {
                    // Get RMSE value if available
                    const rmseValue = wellRMSEValues[wellName] || null;
                    
                    // Create new icon with updated name visibility
                    const newIcon = createCustomDivIcon(well, rmseValue, showNames);
                    
                    if (newIcon) {
                        marker.setIcon(newIcon);
                    }
                }
            });
        });
        
        return div;
    };
    nameToggle.addTo(map);

    // -------- ADD LEGEND FOR WELL TYPES -------- //
    const legend = L.control({ position: 'topright' });

    legend.onAdd = function () {
        const div = L.DomUtil.create('div', 'legend-container p-2 bg-white border border-gray-300 rounded shadow-md');
        div.style.lineHeight = '1.2';
        div.innerHTML = `<strong class="block text-center mb-1" style="font-size: 12px; margin-bottom: 4px;">Well Types</strong>`;

        // Add well type layers to legend
        Object.keys(layerGroups).forEach(tipo => {
            const color = tipo_colors[tipo] || 'gray';

            const item = document.createElement('div');
            item.className = 'legend-item flex items-center';
            item.style.marginBottom = '1px';
            item.style.lineHeight = '1.1';
            item.style.fontSize = '11px';

            // Checkbox
            const checkbox = document.createElement('input');
            checkbox.type = 'checkbox';
            checkbox.checked = true;
            checkbox.dataset.tipo = tipo;
            checkbox.className = 'mr-2';
            checkbox.style.width = '12px';
            checkbox.style.height = '12px';

            // Color box
            const colorBox = document.createElement('div');
            colorBox.style.width = '12px';
            colorBox.style.height = '12px';
            colorBox.style.backgroundColor = color;
            colorBox.style.border = '1px solid black';
            colorBox.style.marginRight = '6px';

            // Label
            const label = document.createElement('span');
            label.innerText = tipo;
            label.style.fontSize = '11px';
            label.style.lineHeight = '1.1';

            item.appendChild(checkbox);
            item.appendChild(colorBox);
            item.appendChild(label);
            div.appendChild(item);

            // Toggle visibility when checkbox is clicked
            checkbox.addEventListener('change', () => {
                if (checkbox.checked) {
                    map.addLayer(layerGroups[tipo]);
                } else {
                    map.removeLayer(layerGroups[tipo]);
                }
                
                // No need for additional logic here since the layer group visibility
                // automatically handles which markers are shown/hidden
            });
        });

        return div;
    };

    legend.addTo(map);

    // -------- ADD RMSE MODE LEGEND WHEN ACTIVE -------- //
    let rmseLegend = null;
    
    function createRMSELegend() {
        if (rmseLegend) {
            map.removeControl(rmseLegend);
        }
        
        rmseLegend = L.control({ position: 'bottomleft' });
        rmseLegend.onAdd = function() {
            const div = L.DomUtil.create('div', 'rmse-legend p-3 bg-white border border-gray-300 rounded shadow-md');
            
            // Show min-max values in the legend to provide context
            const minRMSE = wellRMSEMinMax.min.toFixed(2);
            const maxRMSE = wellRMSEMinMax.max.toFixed(2);
            
            let legendContent = `<strong class="block text-center mb-2">RMSE Values</strong>`;
            
            // Add display mode selector
            legendContent += `
                <div style="margin-bottom: 12px; border-bottom: 1px solid #e5e7eb; padding-bottom: 8px;">
                    <div style="font-size: 12px; font-weight: bold; margin-bottom: 6px; color: #374151;">Modo de Visualización:</div>
                    <div style="display: flex; flex-direction: column; gap: 4px;">
                        <label style="display: flex; align-items: center; cursor: pointer; font-size: 11px;">
                            <input type="radio" name="map-rmse-display-mode" value="color" ${rmseDisplayMode === 'color' ? 'checked' : ''} style="margin-right: 6px;">
                            <span>🎨 Color</span>
                        </label>
                        <label style="display: flex; align-items: center; cursor: pointer; font-size: 11px;">
                            <input type="radio" name="map-rmse-display-mode" value="size" ${rmseDisplayMode === 'size' ? 'checked' : ''} style="margin-right: 6px;">
                            <span>📏 Tamaño</span>
                        </label>
                        <label style="display: flex; align-items: center; cursor: pointer; font-size: 11px;">
                            <input type="radio" name="map-rmse-display-mode" value="both" ${rmseDisplayMode === 'both' ? 'checked' : ''} style="margin-right: 6px;">
                            <span>🎨📏 Color + Tamaño</span>
                        </label>
                    </div>
                </div>
            `;
            
            // Add visual representation based on display mode
            if (rmseDisplayMode === 'color' || rmseDisplayMode === 'both') {
                legendContent += `
                    <div style="display: flex; align-items: center; margin-bottom: 8px;">
                        <div style="flex-grow: 1; height: 20px; background: linear-gradient(to right, blue, purple, red); border-radius: 4px; border: 1px solid black;"></div>
                    </div>
                    <div style="display: flex; justify-content: space-between; margin-bottom: 8px;">
                        <span style="font-size: 11px; font-weight: bold;">${minRMSE} (Mejor)</span>
                        <span style="font-size: 11px; font-weight: bold;">${maxRMSE} (Peor)</span>
                    </div>`;
            }
            
            if (rmseDisplayMode === 'size' || rmseDisplayMode === 'both') {
                legendContent += `
                    <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 8px;">
                        <div style="display: flex; align-items: center;">
                            <div style="width: 12px; height: 12px; background-color: #666; border-radius: 50%; margin-right: 4px;"></div>
                            <span style="font-size: 10px;">Mejor</span>
                        </div>
                        <div style="display: flex; align-items: center;">
                            <div style="width: 20px; height: 20px; background-color: #666; border-radius: 50%; margin-right: 4px;"></div>
                            <span style="font-size: 10px;">Intermedio</span>
                        </div>
                        <div style="display: flex; align-items: center;">
                            <div style="width: 28px; height: 28px; background-color: #666; border-radius: 50%; margin-right: 4px;"></div>
                            <span style="font-size: 10px;">Peor</span>
                        </div>
                    </div>`;
            }
            
            // Add informational note
            legendContent += `
                <div style="font-size: 10px; color: #6b7280; font-style: italic; margin-top: 8px; border-top: 1px solid #e5e7eb; padding-top: 6px;">
                    Nota: Pozos sin RMSE están ocultos
                </div>
            `;
            
            div.innerHTML = legendContent;
            
            // Add event listeners to the radio buttons after the element is added to DOM
            setTimeout(() => {
                const radioButtons = div.querySelectorAll('input[name="map-rmse-display-mode"]');
                radioButtons.forEach(radio => {
                    radio.addEventListener('change', (e) => {
                        if (e.target.checked) {
                            const newDisplayMode = e.target.value;
                            console.log(`🎨 [Map] RMSE display mode changed to: ${newDisplayMode} (from legend)`);
                            
                            // Update the global display mode
                            rmseDisplayMode = newDisplayMode;
                            
                            // Update scatter plot state if it exists
                            if (typeof window.scatterState !== 'undefined') {
                                window.scatterState.rmseDisplayMode = newDisplayMode;
                            }
                            
                            // Recreate the legend with new mode
                            createRMSELegend();
                            
                            // Re-apply visibility mask to update marker appearances
                            applyVisibilityMask(currentVisibilityMask);
                        }
                    });
                });
            }, 100);
            
            return div;
        };
        
        rmseLegend.addTo(map);
    }

    // -------- ADD SHAPES IF AVAILABLE -------- //
    // Check if shapes_data exists (passed from Python)
    if (typeof shapes_data !== 'undefined' && Object.keys(shapes_data).length > 0) {
        const shapesControl = L.control({ position: 'bottomright' });
        
        // Load saved shape settings
        const savedShapeSettings = JSON.parse(localStorage.getItem('shapeSettings') || '{}');
        
        shapesControl.onAdd = function() {
            const div = L.DomUtil.create('div', 'shapes-container p-2 bg-white border border-gray-300 rounded shadow-md');
            div.style.lineHeight = '1.2';
            div.innerHTML = `<strong class="block text-center mb-1" style="font-size: 12px; margin-bottom: 4px;">Shapes</strong>`;
            
            // Process each shape
            Object.entries(shapes_data).forEach(([shapeName, shapeData]) => {
                // Use saved settings or defaults
                const savedSettings = savedShapeSettings[shapeName] || {};
                const defaultColor = savedSettings.color || '#3388ff';
                const defaultLineWidth = savedSettings.lineWidth || 2;
                const isVisible = savedSettings.visible || false;
                
                shapeColors[shapeName] = defaultColor;
                shapeLineWidths[shapeName] = defaultLineWidth;
                
                // Create shape layer
                const shapeLayer = L.geoJSON(shapeData, {
                    style: {
                        color: defaultColor,
                        weight: defaultLineWidth,
                        opacity: 0.8,
                        fillOpacity: 0.2
                    }
                });
                
                // Store the layer
                shapeLayers[shapeName] = shapeLayer;
                
                // Add to map if it was previously visible
                if (isVisible) {
                    shapeLayer.addTo(map);
                }
                
                // Create UI for this shape
                const shapeItem = document.createElement('div');
                shapeItem.className = 'shape-item';
                shapeItem.style.marginBottom = '1px';
                shapeItem.style.fontSize = '11px';
                
                // Shape controls container
                const controlsContainer = document.createElement('div');
                controlsContainer.className = 'flex items-center justify-between';
                controlsContainer.style.marginBottom = '1px';
                controlsContainer.style.lineHeight = '1.1';
                
                // Checkbox and label container
                const checkLabelContainer = document.createElement('div');
                checkLabelContainer.className = 'flex items-center';
                
                // Checkbox
                const checkbox = document.createElement('input');
                checkbox.type = 'checkbox';
                checkbox.checked = isVisible; // Restore saved state
                checkbox.dataset.shape = shapeName;
                checkbox.className = 'mr-2';
                checkbox.style.width = '12px';
                checkbox.style.height = '12px';
                
                // Label
                const label = document.createElement('span');
                label.innerText = shapeName;
                label.className = 'text-sm';
                label.style.fontSize = '11px';
                label.style.lineHeight = '1.1';
                
                // Controls right side container
                const rightControlsContainer = document.createElement('div');
                rightControlsContainer.className = 'flex items-center gap-2';
                
                // Color picker
                const colorPicker = document.createElement('input');
                colorPicker.type = 'color';
                colorPicker.value = defaultColor; // Restore saved color
                colorPicker.className = 'w-5 h-5';
                colorPicker.dataset.shape = shapeName;
                
                // Line width input
                const lineWidthInput = document.createElement('input');
                lineWidthInput.type = 'number';
                lineWidthInput.value = defaultLineWidth; // Restore saved line width
                lineWidthInput.min = '1';
                lineWidthInput.max = '10';
                lineWidthInput.step = '1';
                lineWidthInput.className = 'w-10 h-5 text-xs border border-gray-300 rounded text-center';
                lineWidthInput.dataset.shape = shapeName;
                lineWidthInput.title = 'Line Width';
                
                // Add elements to containers
                checkLabelContainer.appendChild(checkbox);
                checkLabelContainer.appendChild(label);
                rightControlsContainer.appendChild(colorPicker);
                rightControlsContainer.appendChild(lineWidthInput);
                controlsContainer.appendChild(checkLabelContainer);
                controlsContainer.appendChild(rightControlsContainer);
                shapeItem.appendChild(controlsContainer);
                
                // Add to main container
                div.appendChild(shapeItem);
                
                // Function to save shape settings
                function saveShapeSettings() {
                    const currentSettings = JSON.parse(localStorage.getItem('shapeSettings') || '{}');
                    currentSettings[shapeName] = {
                        visible: checkbox.checked,
                        color: colorPicker.value,
                        lineWidth: parseInt(lineWidthInput.value) || 1
                    };
                    localStorage.setItem('shapeSettings', JSON.stringify(currentSettings));
                    console.log(`💾 [Map] Saved shape settings for "${shapeName}":`, currentSettings[shapeName]);
                }
                
                // Add event listeners with persistence
                checkbox.addEventListener('change', () => {
                    if (checkbox.checked) {
                        shapeLayer.addTo(map);
                    } else {
                        map.removeLayer(shapeLayer);
                    }
                    saveShapeSettings();
                });
                
                colorPicker.addEventListener('input', (e) => {
                    const newColor = e.target.value;
                    shapeColors[shapeName] = newColor;
                    
                    // Update style
                    shapeLayer.setStyle({
                        color: newColor,
                        fillColor: newColor
                    });
                    saveShapeSettings();
                });
                
                lineWidthInput.addEventListener('input', (e) => {
                    const newWidth = parseInt(e.target.value) || 1;
                    shapeLineWidths[shapeName] = newWidth;
                    
                    // Update style
                    shapeLayer.setStyle({
                        weight: newWidth
                    });
                    saveShapeSettings();
                });
            });
            
            return div;
        };
        
        shapesControl.addTo(map);
    }

    // Function to update a marker icon based on RMSE value
    function updateMarkerIcon(wellName) {
        const marker = wellMarkers[wellName];
        if (!marker) return;
        
        // Find the well in the original wells array
        const well = wells.find(w => w.punto === wellName);
        if (!well) return;
        
        // Get RMSE value if available
        const rmseValue = wellRMSEValues[wellName] || null;
        
        // Get current name visibility state
        const showNames = document.getElementById('well-names-toggle')?.checked ?? true;
        
        // Create new icon with current name visibility
        const newIcon = createCustomDivIcon(well, rmseValue, showNames);
        
        // Check if the icon is valid (not null)
        if (newIcon) {
            // Update the marker icon
            marker.setIcon(newIcon);
            
            // Update popup content
            marker.bindPopup(`
                <div style="font-family: Arial, sans-serif;">
                    <b>${well["punto"]}</b><br>
                    ${Object.entries(well)
                        .filter(([key]) => key !== "punto" && key !== "lat" && key !== "lon")
                        .map(([key, value]) => `${key}: ${value}`)
                        .join('<br>')}
                    ${rmseValue !== null ? `<br><b>RMSE: ${rmseValue.toFixed(3)}</b>` : ''}
                </div>
            `);
        }
        
        return newIcon !== null;
    }

    // Click event for map markers
    Object.entries(wellMarkers).forEach(([wellName, marker]) => {
        marker.on('click', (e) => {
            // Always prevent default behavior and stop propagation
            e.originalEvent.preventDefault();
            e.originalEvent.stopPropagation();
            
            // Keep the current zoom level
            const currentZoom = map.getZoom();
            const activeTab = window.TabManager.getActiveTab();
            
            console.log(`Map marker clicked: ${wellName} (Active tab: ${activeTab})`);
            
            if (activeTab === 'obs-vs-sim') {
                const wellSelector = document.getElementById('well-selector');
                wellSelector.value = wellName;
                // Trigger the change event manually
                const event = new Event('change');
                wellSelector.dispatchEvent(event);
                
                // Pan to the well without changing zoom
                const wellLatLng = marker.getLatLng();
                map.setView(wellLatLng, currentZoom, { animate: true });
                
                // Enable export button
                const exportButton = document.getElementById('export-single-well');
                if (exportButton) {
                    exportButton.disabled = false;
                    exportButton.classList.remove('bg-gray-400', 'cursor-not-allowed');
                    exportButton.classList.add('bg-indigo-600', 'hover:bg-indigo-700');
                }
            } else if (activeTab === 'habilitacion') {
                // Handle Habilitacion tab well selection
                if (typeof window.updateHabilitacionWell === 'function') {
                    window.updateHabilitacionWell(wellName);
                } else {
                    // Fallback method
                    const wellSelector = document.getElementById('hab-well-select');
                    if (wellSelector) {
                        wellSelector.value = wellName;
                        // Trigger the change event manually
                        const event = new Event('change');
                        wellSelector.dispatchEvent(event);
                    }
                }
                
                // Pan to the well without changing zoom
                const wellLatLng = marker.getLatLng();
                map.setView(wellLatLng, currentZoom, { animate: true });
            } else if (activeTab === 'scatter-plot') {
                // Handle scatter plot tab if needed (existing functionality)
                // This might already be handled in the scatter plot module
            }
        });
    });

    // -------- RETURN OBJECTS FOR EXTERNAL USE -------- //
    return {
        map,
        wellMarkers,
        layerGroups,
        shapeLayers,
        toggleShape: function(shapeName, visible) {
            if (shapeLayers[shapeName]) {
                if (visible) {
                    shapeLayers[shapeName].addTo(map);
                } else {
                    map.removeLayer(shapeLayers[shapeName]);
                }
                return true;
            }
            return false;
        },
        setShapeColor: function(shapeName, color) {
            if (shapeLayers[shapeName]) {
                shapeColors[shapeName] = color;
                shapeLayers[shapeName].setStyle({
                    color: color,
                    fillColor: color
                });
                return true;
            }
            return false;
        },
        setShapeLineWidth: function(shapeName, width) {
            if (shapeLayers[shapeName]) {
                shapeLineWidths[shapeName] = width;
                shapeLayers[shapeName].setStyle({
                    weight: width
                });
                return true;
            }
            return false;
        },
        panToWell: function(wellName) {
            if (wellName && wellMarkers[wellName]) {
                const wellLatLng = wellMarkers[wellName].getLatLng();
                const currentZoom = map.getZoom();
                map.setView(wellLatLng, currentZoom, { animate: true });  
                wellMarkers[wellName].openPopup();
            }
        },
        // New method to zoom to a specific well (for scatter plot clicks)
        zoomToWell: function(wellName, zoomLevel = 16) {
            if (wellName && wellMarkers[wellName]) {
                const wellLatLng = wellMarkers[wellName].getLatLng();
                console.log(`🔍 [Map] Zooming to well "${wellName}" at zoom level ${zoomLevel}`);
                map.setView(wellLatLng, zoomLevel, { animate: true });  
                wellMarkers[wellName].openPopup();
                return true;
            }
            console.warn(`⚠️ [Map] Cannot zoom to well "${wellName}" - marker not found`);
            return false;
        },
        // New method to set RMSE values for wells
        setWellRMSEValues: function(rmseValues) {
            // Find min and max RMSE values for better scaling
            let minRMSE = Infinity;
            let maxRMSE = 0;
            
            Object.values(rmseValues).forEach(value => {
                if (value < minRMSE) minRMSE = value;
                if (value > maxRMSE) maxRMSE = value;
            });
            
            // Store min/max for color calculations
            wellRMSEMinMax = {
                min: minRMSE,
                max: maxRMSE
            };
            
            // Store the RMSE values
            Object.keys(rmseValues).forEach(well => {
                wellRMSEValues[well] = rmseValues[well];
            });
            
            // If in RMSE mode, reapply the current visibility mask
            if (isRMSEMode) {
                applyVisibilityMask(currentVisibilityMask);
            }
        },
        // New method to toggle RMSE visualization mode
        toggleRMSEMode: function(enabled, displayMode = 'color') {
            isRMSEMode = enabled;
            rmseDisplayMode = displayMode;
            
            console.log(`🗺️ [Map] RMSE mode: ${enabled ? 'ENABLED' : 'DISABLED'}, Display mode: ${displayMode}`);
            
            // Add or remove RMSE legend
            if (enabled) {
                createRMSELegend();
            } else if (rmseLegend) {
                map.removeControl(rmseLegend);
                rmseLegend = null;
            }
            
            // Reapply the current visibility mask
            applyVisibilityMask(currentVisibilityMask);
            
            return true;
        }
    };
}
