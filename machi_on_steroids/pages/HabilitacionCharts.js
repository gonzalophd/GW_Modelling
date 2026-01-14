// HabilitacionCharts.js - Hydrogeological Stratigraphy Visualization

// Global variable to store current reference lines for habilitacion charts
let currentReferenceLines = {
    observed: null,
    simulated: []
};

function initializeHabilitacionTab(contentContainer = null) {
    console.log('🏗️ [HabilitacionCharts] Initializing Habilitacion tab');
    
    // Use provided container or default
    const targetContainer = contentContainer || document.getElementById('tab-content');
    if (!targetContainer) {
        console.error('❌ [HabilitacionCharts] Target container not found');
        return;
    }

    // Check if habilitacion data exists
    if (!habilitacionData || Object.keys(habilitacionData).length === 0) {
        console.warn('⚠️ [HabilitacionCharts] No Habilitacion data available');
        targetContainer.innerHTML = `
            <div class="flex items-center justify-center h-full">
                <div class="text-center space-y-4">
                    <div class="text-6xl">🏗️</div>
                        <div>
                        <h3 class="text-lg font-semibold text-gray-700">No hay datos de habilitación disponibles</h3>
                        <p class="text-sm text-gray-500">Por favor, asegúrese de que el archivo Habilitacion.xlsx esté presente en la carpeta Database</p>
                        </div>
                    </div>
            </div>
        `;
        return;
    }
                    
    const hasBothSheets = Object.keys(habilitacionData).length > 1;
    
    const content = hasBothSheets ? `
        <div class="space-y-2">
                    <!-- Controls Section -->
            <div class="hab-controls bg-white p-3 rounded-lg border border-gray-200 mb-3">
                <div class="grid grid-cols-3 gap-3">
                    <div>
                        <label class="block text-sm font-medium text-gray-700 mb-1">Pozo</label>
                        <select id="hab-well-select" class="w-full p-2 border border-gray-300 rounded-md text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500">
                            <option value="">Seleccionar pozo...</option>
                                    </select>
                                </div>
                    <div>
                        <label class="block text-sm font-medium text-gray-700 mb-1">Hoja de Datos</label>
                        <select id="hab-sheet-select" class="w-full p-2 border border-gray-300 rounded-md text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500">
                            <option value="">Seleccionar hoja...</option>
                                    </select>
                                </div>
                    <div>
                        <label class="block text-sm font-medium text-gray-700 mb-1">Simulación</label>
                        <select id="hab-simulation-select" class="w-full p-2 border border-gray-300 rounded-md text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500">
                            <option value="">Ninguna (solo observado)</option>
                            <option value="all">Todas las simulaciones</option>
                        </select>
                            </div>
                        </div>
            </div>

            <!-- Observado vs Simulado Chart Section -->
            <div id="hab-obs-sim-section" class="bg-white rounded-lg border border-gray-200 mb-2" style="display: none;">
                <div class="p-2">
                    <div class="text-center text-sm text-blue-600 mb-2 font-medium">
                        💡 Selecciona un punto en el gráfico para verlo reflejado en la habilitación
                    </div>
                    <div id="hab-obs-sim-chart" style="height: 180px; max-height: 180px; overflow: hidden;"></div>
                    </div>
                </div>
                
            <!-- Habilitacion Charts Section -->
            <div class="grid grid-cols-2 gap-2">
                <div class="bg-white rounded-lg border border-gray-200">
                    <div class="p-2">
                        <h4 class="text-sm font-medium text-gray-700 mb-2 text-center">Geo_Numerica</h4>
                        <div id="hab-chart-container-numerica" style="height: 450px; max-height: 450px; overflow: hidden;"></div>
                    </div>
                </div>
                <div class="bg-white rounded-lg border border-gray-200">
                    <div class="p-2">
                        <h4 class="text-sm font-medium text-gray-700 mb-2 text-center">Geo_Real</h4>
                        <div id="hab-chart-container-real" style="height: 450px; max-height: 450px; overflow: hidden;"></div>
            </div>
                    </div>
            </div>

            <!-- Legend Section -->
            <div class="bg-white rounded-lg border border-gray-200 p-2 mt-2">
                <div id="hab-legend-container" style="max-height: 80px; overflow-y: auto;"></div>
                    </div>
                </div>
                ` : `
        <div class="space-y-2">
            <!-- Controls Section -->
            <div class="hab-controls bg-white p-3 rounded-lg border border-gray-200 mb-3">
                <div class="grid grid-cols-3 gap-3">
                    <div>
                        <label class="block text-sm font-medium text-gray-700 mb-1">Pozo</label>
                        <select id="hab-well-select" class="w-full p-2 border border-gray-300 rounded-md text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500">
                            <option value="">Seleccionar pozo...</option>
                        </select>
                </div>
                    <div>
                        <label class="block text-sm font-medium text-gray-700 mb-1">Hoja de Datos</label>
                        <select id="hab-sheet-select" class="w-full p-2 border border-gray-300 rounded-md text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500">
                            <option value="">Seleccionar hoja...</option>
                        </select>
                    </div>
                    <div>
                        <label class="block text-sm font-medium text-gray-700 mb-1">Simulación</label>
                        <select id="hab-simulation-select" class="w-full p-2 border border-gray-300 rounded-md text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500">
                            <option value="">Ninguna (solo observado)</option>
                            <option value="all">Todas las simulaciones</option>
                        </select>
                    </div>
                </div>
            </div>

            <!-- Observado vs Simulado Chart Section -->
            <div id="hab-obs-sim-section" class="bg-white rounded-lg border border-gray-200 mb-2" style="display: none;">
                <div class="p-2">
                    <div class="text-center text-sm text-blue-600 mb-2 font-medium">
                        💡 Selecciona un punto en el gráfico para verlo reflejado en la habilitación
                    </div>
                    <div id="hab-obs-sim-chart" style="height: 180px; max-height: 180px; overflow: hidden;"></div>
                </div>
            </div>

            <!-- Single Habilitacion Chart -->
            <div class="bg-white rounded-lg border border-gray-200">
                <div class="p-2">
                    <div id="hab-chart-container" style="height: 450px; max-height: 450px; overflow: hidden;"></div>
                </div>
            </div>

            <!-- Legend Section -->
            <div class="bg-white rounded-lg border border-gray-200 p-2 mt-2">
                <div id="hab-legend-container" style="max-height: 80px; overflow-y: auto;"></div>
            </div>
        </div>
    `;
    
    // Clear existing content and add new content
    targetContainer.innerHTML = '';
    targetContainer.insertAdjacentHTML('beforeend', content);
    
    // Populate well selector with all available wells from all habilitacion sheets
    const wellSelect = document.getElementById('hab-well-select');
    const allWells = new Set();
    
    Object.values(habilitacionData).forEach(sheetData => {
        Object.keys(sheetData).forEach(well => allWells.add(well));
    });
    
    // Sort wells alphabetically
    const sortedWells = Array.from(allWells).sort();
    
    sortedWells.forEach(wellName => {
        const option = document.createElement('option');
        option.value = wellName;
        option.textContent = wellName;
        wellSelect.appendChild(option);
    });
    
    // Add change event listener for well selection
    if (wellSelect) {
        wellSelect.addEventListener('change', function() {
            const selectedWell = this.value;
            
            console.log(`🔄 [HabilitacionCharts] Well selector changed to: ${selectedWell}`);
            
            // Update global well selection
            if (typeof window.GlobalWellManager !== 'undefined') {
                window.GlobalWellManager.setCurrentWell(selectedWell);
                console.log(`🌐 [HabilitacionCharts] Updated global well to: ${selectedWell}`);
            }
            
            updateSheetDropdownForWell(selectedWell);
        });
        
        // Register listener for global well changes from other tabs
        if (typeof window.GlobalWellManager !== 'undefined') {
            window.GlobalWellManager.addWellSelectionListener((wellName) => {
                console.log(`📡 [HabilitacionCharts] Received global well change notification: ${wellName}`);
                console.log(`📡 [HabilitacionCharts] Current well selector value: ${wellSelect.value}`);
                
                // Only update if different from current selection to avoid loops
                if (wellSelect.value !== (wellName || '')) {
                    console.log(`🔄 [HabilitacionCharts] Syncing well selection from global: "${wellSelect.value}" -> "${wellName}"`);
                    wellSelect.value = wellName || '';
                    updateSheetDropdownForWell(wellName || '');
                } else {
                    console.log(`⚪ [HabilitacionCharts] Global well matches current selection, no action needed`);
                }
            });
            
            // Initialize with current global well if it exists
            const currentGlobalWell = window.GlobalWellManager.getCurrentWell();
            if (currentGlobalWell) {
                console.log(`🔄 [HabilitacionCharts] Initializing with global well: ${currentGlobalWell}`);
                
                // Check if this well exists in our options
                const wellOption = Array.from(wellSelect.options).find(option => option.value === currentGlobalWell);
                if (wellOption) {
                    console.log(`✅ [HabilitacionCharts] Global well ${currentGlobalWell} found in options, setting selection`);
                    wellSelect.value = currentGlobalWell;
                    updateSheetDropdownForWell(currentGlobalWell);
                } else {
                    console.log(`⚠️ [HabilitacionCharts] Global well ${currentGlobalWell} not found in habilitacion options`);
                }
            }
        }
    }

    // Initialize sheet dropdown
    updateSheetDropdownForWell('');
    
    // Event listeners for other dropdowns
    const sheetSelect = document.getElementById('hab-sheet-select');
    if (sheetSelect) {
        sheetSelect.addEventListener('change', updateHabilitacionChart);
    }
    
    const simulationSelect = document.getElementById('hab-simulation-select');
    if (simulationSelect) {
        // Add individual simulation options
        if (typeof simVersions !== 'undefined' && simVersions) {
            simVersions.forEach(version => {
                const option = document.createElement('option');
                option.value = version;
                option.textContent = version;
                simulationSelect.appendChild(option);
            });
        }
        simulationSelect.addEventListener('change', updateHabilitacionChart);
    }
    
    console.log('✅ [HabilitacionCharts] Habilitacion tab initialized');
}

function updateHabilitacionChart() {
    console.log(`🔍 [HabilitacionCharts] === DEBUGGING updateHabilitacionChart START ===`);
    
    const wellSelect = document.getElementById('hab-well-select');
    const sheetSelect = document.getElementById('hab-sheet-select');
    const simulationSelect = document.getElementById('hab-simulation-select');
    
    console.log(`🔍 [HabilitacionCharts] Elements found:`, {
        wellSelect: !!wellSelect,
        sheetSelect: !!sheetSelect,
        simulationSelect: !!simulationSelect
    });
    
    if (!wellSelect || !sheetSelect || !simulationSelect) {
        console.error('❌ [HabilitacionCharts] Required selectors not found');
        return;
    }
    
    const selectedWell = wellSelect.value;
    const selectedSheet = sheetSelect.value;
    const selectedSimulation = simulationSelect.value;
    
    console.log(`🔍 [HabilitacionCharts] Current selections:`, {
        selectedWell,
        selectedSheet,
        selectedSimulation,
        wellSelectOptions: wellSelect.options.length,
        sheetSelectOptions: sheetSelect.options.length
    });
    
    console.log(`🔄 [HabilitacionCharts] Chart update requested: well=${selectedWell}, sheet=${selectedSheet}, simulation=${selectedSimulation}`);
    
    if (!selectedWell) {
        console.log('📊 [HabilitacionCharts] No well selected, clearing charts');
        clearAllCharts();
        return;
    }
    
    // Zoom to selected well on map
    console.log(`🔍 [HabilitacionCharts] Zooming to well: ${selectedWell}`);
    zoomToWellOnMap(selectedWell);
    
    // Check if we have habilitacion data for this well
    console.log(`🔍 [HabilitacionCharts] Checking habilitacion data availability for ${selectedWell}`);
    console.log(`🔍 [HabilitacionCharts] Available habilitacion sheets:`, Object.keys(habilitacionData));
    
    const hasHabilitacionData = Object.keys(habilitacionData).some(sheet => {
        const hasData = habilitacionData[sheet][selectedWell];
        console.log(`🔍 [HabilitacionCharts] Sheet ${sheet} has data for ${selectedWell}:`, !!hasData);
        return hasData;
    });
    
    console.log(`🔍 [HabilitacionCharts] Well ${selectedWell} has habilitacion data:`, hasHabilitacionData);
    
    if (!hasHabilitacionData) {
        console.warn(`⚠️ [HabilitacionCharts] No habilitacion data found for well: ${selectedWell}`);
        clearAllCharts();
        
        // Display message indicating no data available for this well
        const hasBothSheets = Object.keys(habilitacionData).length > 1;
        
        if (hasBothSheets) {
            // Dual sheet mode - show message in both containers
            const containers = ['hab-chart-container-numerica', 'hab-chart-container-real'];
            containers.forEach(containerId => {
                const container = document.getElementById(containerId);
                if (container) {
                    container.innerHTML = `
                        <div class="flex items-center justify-center h-full bg-gray-50 border-2 border-dashed border-gray-300 rounded-lg">
                            <div class="text-center p-6">
                                <svg class="w-12 h-12 mx-auto text-gray-400 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9.172 16.172a4 4 0 015.656 0M9 12h6m-6-4h6m2 5.291A7.962 7.962 0 0112 15c-2.287 0-4.33.957-5.798 2.493l-.708-.707A8.963 8.963 0 0112 13.5c2.63 0 5.066 1.129 6.745 3.036l-.707.707A7.963 7.963 0 0012 15z"></path>
                                </svg>
                                <h3 class="text-lg font-semibold text-gray-700 mb-2">Sin datos de habilitación</h3>
                                <p class="text-sm text-gray-500">No hay información de habilitación disponible para el pozo <strong>${selectedWell}</strong></p>
                                <p class="text-xs text-gray-400 mt-2">Seleccione otro pozo para ver los datos de habilitación</p>
                            </div>
                        </div>
                    `;
                }
            });
        } else {
            // Single sheet mode - show message in main container
            const container = document.getElementById('hab-chart-container');
            if (container) {
                container.innerHTML = `
                    <div class="flex items-center justify-center h-full bg-gray-50 border-2 border-dashed border-gray-300 rounded-lg">
                        <div class="text-center p-8">
                            <svg class="w-16 h-16 mx-auto text-gray-400 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9.172 16.172a4 4 0 015.656 0M9 12h6m-6-4h6m2 5.291A7.962 7.962 0 0112 15c-2.287 0-4.33.957-5.798 2.493l-.708-.707A8.963 8.963 0 0112 13.5c2.63 0 5.066 1.129 6.745 3.036l-.707.707A7.963 7.963 0 0012 15z"></path>
                            </svg>
                            <h3 class="text-lg font-semibold text-gray-700 mb-2">Sin datos de habilitación</h3>
                            <p class="text-sm text-gray-500">No hay información de habilitación disponible para el pozo <strong>${selectedWell}</strong></p>
                            <p class="text-xs text-gray-400 mt-2">Seleccione otro pozo para ver los datos de habilitación</p>
                        </div>
                    </div>
                `;
            }
        }
        
        return;
    }
    
    // Show/hide observado vs simulado chart based on sheet selection (always show if sheet is selected)
    console.log(`🔍 [HabilitacionCharts] Checking obs vs sim chart conditions:`, {
        hasSelectedSimulation: !!(selectedSimulation && selectedSimulation !== ''),
        hasSelectedSheet: !!(selectedSheet && selectedSheet !== '')
    });
    
    if (selectedSheet && selectedSheet !== '') {
        console.log(`🔍 [HabilitacionCharts] Creating obs vs sim chart (simulation: ${selectedSimulation || 'none - observed only'})`);
        updateHabObsSimChart(selectedWell, selectedSheet, selectedSimulation);
    } else {
        console.log(`🔍 [HabilitacionCharts] Hiding obs vs sim chart - no sheet selected`);
        hideObsSimChart();
    }
    
    // Always create habilitacion charts regardless of simulation selection
    console.log(`🔍 [HabilitacionCharts] === CREATING HABILITACION CHARTS ===`);
    const hasBothSheets = Object.keys(habilitacionData).length > 1;
    console.log(`🔍 [HabilitacionCharts] Has both sheets:`, hasBothSheets);
    
    if (hasBothSheets) {
        console.log(`🔍 [HabilitacionCharts] Processing dual sheet mode`);
        
        // Create charts for both sheets with global Y range
        let globalYRange = null;
        
        // Calculate global Y range from all available data for this well
        const allDepths = [];
        Object.keys(habilitacionData).forEach(sheetName => {
            const wellData = habilitacionData[sheetName][selectedWell];
            if (wellData) {
                console.log(`🔍 [HabilitacionCharts] Sheet ${sheetName} data for ${selectedWell}:`, {
                    UH_count: wellData.UH?.length,
                    Inicio_count: wellData.Inicio?.length,
                    Fin_count: wellData.Fin?.length
                });
                allDepths.push(...wellData.Inicio, ...wellData.Fin);
            }
        });
        
        if (allDepths.length > 0) {
            const minDepth = Math.min(...allDepths);
            const maxDepth = Math.max(...allDepths);
            const depthRange = maxDepth - minDepth;
            const padding = Math.max(10, depthRange * 0.05);
            globalYRange = [minDepth - padding, maxDepth + padding];
            console.log(`🔍 [HabilitacionCharts] Global Y range calculated:`, globalYRange);
        }
        
        // Create charts for available sheets
        Object.keys(habilitacionData).forEach(sheetName => {
            const wellData = habilitacionData[sheetName][selectedWell];
            if (wellData) {
                const containerId = sheetName === 'Geo_Numerica' ? 'hab-chart-container-numerica' : 'hab-chart-container-real';
                console.log(`🔍 [HabilitacionCharts] Creating chart for sheet ${sheetName} in container ${containerId}`);
                createStratigraphyChart(selectedWell, wellData, sheetName, containerId, globalYRange, selectedSimulation, selectedSheet);
            } else {
                console.log(`🔍 [HabilitacionCharts] No data for sheet ${sheetName}`);
            }
        });
        
        // Create combined legend - always show it
        const legendContainer = document.getElementById('hab-legend-container');
        console.log(`🔍 [HabilitacionCharts] Legend container found:`, !!legendContainer);
        
        if (legendContainer) {
            const allUHs = new Set();
            Object.keys(habilitacionData).forEach(sheetName => {
                const wellData = habilitacionData[sheetName][selectedWell];
                if (wellData) {
                    wellData.UH.forEach(uh => allUHs.add(uh));
                }
            });
            
            console.log(`🔍 [HabilitacionCharts] All UHs for legend:`, Array.from(allUHs));
            
            if (allUHs.size > 0) {
                const uhColors = generateUHColors(Array.from(allUHs));
                createStratigraphyLegend(Array.from(allUHs), uhColors, legendContainer);
                console.log(`✅ [HabilitacionCharts] Legend created with ${allUHs.size} UH types`);
            } else {
                console.warn(`⚠️ [HabilitacionCharts] No UH data found for legend`);
            }
        }
    } else {
        console.log(`🔍 [HabilitacionCharts] Processing single sheet mode`);
        
        // Single sheet mode
        const availableSheet = Object.keys(habilitacionData)[0];
        const wellData = habilitacionData[availableSheet][selectedWell];
        
        console.log(`🔍 [HabilitacionCharts] Available sheet:`, availableSheet);
        console.log(`🔍 [HabilitacionCharts] Well data for ${selectedWell}:`, {
            exists: !!wellData,
            UH_count: wellData?.UH?.length,
            Inicio_count: wellData?.Inicio?.length,
            Fin_count: wellData?.Fin?.length
        });
        
        if (wellData) {
            console.log(`🔍 [HabilitacionCharts] Creating single chart in hab-chart-container`);
            createStratigraphyChart(selectedWell, wellData, availableSheet, 'hab-chart-container', null, selectedSimulation, selectedSheet);
            
            // Create legend for single sheet mode
            const uniqueUHs = [...new Set(wellData.UH)];
            console.log(`🔍 [HabilitacionCharts] Unique UHs for single sheet:`, uniqueUHs);
            
            if (uniqueUHs.length > 0) {
                const uhColors = generateUHColors(uniqueUHs);
                const legendContainer = document.getElementById('hab-legend-container');
                if (legendContainer) {
                    createStratigraphyLegend(uniqueUHs, uhColors, legendContainer);
                    console.log(`✅ [HabilitacionCharts] Single sheet legend created with ${uniqueUHs.length} UH types`);
                }
            }
        } else {
            console.warn(`⚠️ [HabilitacionCharts] No data for single sheet ${availableSheet}`);
        }
    }
    
    console.log(`🔍 [HabilitacionCharts] === DEBUGGING updateHabilitacionChart END ===`);
}

function generateUHColors(uhList) {
    const uniqueUHs = [...new Set(uhList)];
    const colors = {};
    
    console.log(`🎨 [HabilitacionCharts] Generating colors for UHs:`, uniqueUHs);
    console.log(`🎨 [HabilitacionCharts] Available style colors:`, typeof uhStyleColors !== 'undefined' ? uhStyleColors : 'Not defined');
    
    // Additional debugging: check exact keys and values
    if (typeof uhStyleColors !== 'undefined' && uhStyleColors) {
        console.log(`🎨 [HabilitacionCharts] Style colors keys:`, Object.keys(uhStyleColors));
        console.log(`🎨 [HabilitacionCharts] Style colors values:`, Object.values(uhStyleColors));
        
        // Check exact matches for each UH
        uniqueUHs.forEach(uh => {
            console.log(`🎨 [HabilitacionCharts] Checking UH: "${uh}" (type: ${typeof uh})`);
            if (uhStyleColors[uh]) {
                console.log(`🎨 [HabilitacionCharts] ✅ Exact match found for "${uh}": ${uhStyleColors[uh]}`);
            } else {
                console.log(`🎨 [HabilitacionCharts] ❌ No exact match for "${uh}"`);
                // Check if any keys contain this UH
                const similarKeys = Object.keys(uhStyleColors).filter(key => 
                    key.toLowerCase().includes(uh.toLowerCase()) || 
                    uh.toLowerCase().includes(key.toLowerCase())
                );
                if (similarKeys.length > 0) {
                    console.log(`🎨 [HabilitacionCharts] Similar keys found:`, similarKeys);
                }
            }
        });
    }
    
    // Define a professional geological color palette (fallback)
    const colorPalette = [
        '#8B4513', // SaddleBrown - clay/lutita
        '#DEB887', // BurlyWood - fine sand
        '#CD853F', // Peru - medium sand  
        '#D2B48C', // Tan - coarse sand
        '#778899', // LightSlateGray - limestone
        '#708090', // SlateGray - shale/lutite
        '#A0522D', // Sienna - mudstone
        '#2F4F4F', // DarkSlateGray - basement rock
        '#B8860B', // DarkGoldenRod - sandstone
        '#F4A460', // SandyBrown - silty sand
        '#4682B4', // SteelBlue - confined aquifer
        '#87CEEB', // SkyBlue - unconfined aquifer
        '#DAA520', // GoldenRod - aquitard
        '#DDA0DD', // Plum - evaporites
        '#B22222', // FireBrick - volcanic
        '#696969', // DimGray - metamorphic
        '#8FBC8F', // DarkSeaGreen - organic rich
        '#6B8E23', // OliveDrab - mixed formation
        '#BC8F8F', // RosyBrown - weathered rock
        '#D3D3D3'  // LightGray - unknown/other
    ];
    
    uniqueUHs.forEach((uh, index) => {
        let foundColor = null;
        
        // Check if we have a custom color from the Estilo sheet
        if (typeof uhStyleColors !== 'undefined' && uhStyleColors) {
            // Try exact match first
            if (uhStyleColors[uh]) {
                foundColor = uhStyleColors[uh];
                console.log(`🎨 [HabilitacionCharts] ✅ Exact match for "${uh}": ${foundColor}`);
            } else {
                // Try trimmed and normalized match
                const normalizedUH = uh.toString().trim();
                const styleKeys = Object.keys(uhStyleColors);
                
                for (const key of styleKeys) {
                    const normalizedKey = key.toString().trim();
                    if (normalizedKey === normalizedUH) {
                        foundColor = uhStyleColors[key];
                        console.log(`🎨 [HabilitacionCharts] ✅ Normalized match for "${uh}" -> "${key}": ${foundColor}`);
                        break;
                    }
                }
                
                // If still no match, try case-insensitive comparison
                if (!foundColor) {
                    for (const key of styleKeys) {
                        if (key.toString().toLowerCase().trim() === normalizedUH.toLowerCase()) {
                            foundColor = uhStyleColors[key];
                            console.log(`🎨 [HabilitacionCharts] ✅ Case-insensitive match for "${uh}" -> "${key}": ${foundColor}`);
                            break;
                        }
                    }
                }
            }
        }
        
        if (foundColor) {
            colors[uh] = foundColor;
        } else {
            // Use default palette
            const defaultColor = colorPalette[index % colorPalette.length];
            console.log(`🎨 [HabilitacionCharts] ⚪ Using default color for "${uh}": ${defaultColor}`);
            colors[uh] = defaultColor;
        }
    });
    
    console.log(`🎨 [HabilitacionCharts] Final color mapping:`, colors);
    return colors;
}

function createStratigraphyChart(wellName, wellData, sheetName, containerId = 'hab-chart-container', globalYRange = null, selectedSimulation = 'all', selectedSheet = '') {
    const chartContainer = document.getElementById(containerId);
    const legendContainer = document.getElementById('hab-legend-container');
    
    // Note: selectedSimulation parameter is available for future integration with simulation data
    console.log(`📊 [HabilitacionCharts] Creating chart for ${wellName} (${sheetName}) with simulation: ${selectedSimulation}`);
    
    // Define colors for different hydrogeological units
    const uhColors = generateUHColors(wellData.UH);
    
    // Prepare data for the chart
    const traces = [];
    const uniqueUHs = [...new Set(wellData.UH)];
    
    // Create traces for each hydrogeological unit
    uniqueUHs.forEach(uh => {
        const xData = [];
        const yData = [];
        const yBottom = [];
        
        wellData.UH.forEach((unitName, index) => {
            if (unitName === uh) {
                const inicio = wellData.Inicio[index];
                const fin = wellData.Fin[index];
                const thickness = Math.abs(inicio - fin);
                
                // Create rectangle for this unit
                // X values: left edge at -0.4, right edge at 0.4 (width of 0.8)
                // Y values: from fin to inicio
                xData.push(-0.4, 0.4, 0.4, -0.4, -0.4, null);
                yData.push(fin, fin, inicio, inicio, fin, null);
                
                // Add text annotation for unit name
                if (thickness > 15) { // Only add text if layer is thick enough (increased from 10)
                    traces.push({
                        x: [0],
                        y: [(inicio + fin) / 2],
                        mode: 'text',
                        text: [uh],
                        textfont: {
                            size: Math.min(12, Math.max(8, thickness / 15)), // Dynamic text size based on thickness
                            color: 'white',
                            family: 'Segoe UI, Arial, sans-serif'
                        },
                        textposition: 'middle center',
                        showlegend: false,
                        hoverinfo: 'skip'
                    });
                }
                
                // Add hover info trace
                traces.push({
                    x: [0],
                    y: [(inicio + fin) / 2],
                    mode: 'markers',
                    marker: {
                        size: 1,
                        opacity: 0
                    },
                    text: [`<b>${uh}</b><br>Elevación Superior: ${inicio} m<br>Elevación Inferior: ${fin} m<br>Espesor: ${thickness.toFixed(1)} m`],
                    hoverinfo: 'text',
                    name: uh,
                    showlegend: false
                });
            }
        });
        
        if (xData.length > 0) {
            traces.push({
                x: xData,
                y: yData,
                fill: 'toself',
                fillcolor: uhColors[uh],
                line: {
                    color: 'rgba(0,0,0,0.3)',
                    width: 1.5
                },
                mode: 'lines',
                name: uh,
                legendgroup: uh,
                hoverinfo: 'skip'
            });
        }
    });
    
    // Use global range if provided, otherwise calculate local range
    let yAxisRange, depthAxisRange;
    if (globalYRange) {
        yAxisRange = globalYRange;
        depthAxisRange = [globalYRange[1], globalYRange[0]]; // Inverted for depth
    } else {
    const allDepths = [...wellData.Inicio, ...wellData.Fin];
    const minDepth = Math.min(...allDepths);
    const maxDepth = Math.max(...allDepths);
    const depthRange = maxDepth - minDepth;
        const padding = Math.max(10, depthRange * 0.05);
        yAxisRange = [minDepth - padding, maxDepth + padding];
        depthAxisRange = [maxDepth + padding, minDepth - padding];
    }
    
    // Calculate smart tick spacing
    const totalRange = yAxisRange[1] - yAxisRange[0];
    const tickSpacing = Math.max(5, Math.round(totalRange / 12 / 5) * 5); // Round to nearest 5m
    
    const layout = {
        xaxis: {
            range: [-1, 1],
            showticklabels: false,
            showgrid: false,
            zeroline: false,
            visible: false,
            fixedrange: true
        },
        yaxis: {
            title: {
                text: 'Elevación (m)',
                font: { 
                    size: 13, 
                    color: '#1f2937',
                    family: 'Segoe UI, Arial, sans-serif',
                    weight: 'bold'
                },
                standoff: 12
            },
            range: yAxisRange,
            side: 'left',
            showgrid: true,
            gridwidth: 1,
            gridcolor: 'rgba(0,0,0,0.1)',
            tickfont: { 
                size: 11, 
                color: '#374151',
                family: 'Segoe UI, Arial, sans-serif'
            },
            tickmode: 'linear',
            dtick: tickSpacing,
            showline: true,
            linecolor: '#374151',
            linewidth: 1.5,
            mirror: false,
            fixedrange: false
        },
        yaxis2: {
            title: {
                text: 'Profundidad (m)',
                font: { 
                    size: 13, 
                    color: '#92400e',
                    family: 'Segoe UI, Arial, sans-serif',
                    weight: 'bold'
                },
                standoff: 12
            },
            overlaying: 'y',
            side: 'right',
            range: depthAxisRange,
            showgrid: false,
            showticklabels: true,
            tickfont: { 
                size: 11, 
                color: '#92400e',
                family: 'Segoe UI, Arial, sans-serif'
            },
            tickmode: 'linear',
            dtick: tickSpacing,
            showline: true,
            linecolor: '#92400e',
            linewidth: 1.5,
            mirror: false,
            fixedrange: false
        },
        margin: { l: 65, r: 65, t: 15, b: 25 }, // Minimal margins, removed title space
        hovermode: 'closest',
        showlegend: false,
        plot_bgcolor: '#fafafa',
        paper_bgcolor: 'white',
        font: {
            family: 'Segoe UI, Arial, sans-serif'
        }
        // Removed title completely
    };
    
    const config = {
        responsive: true,
        displayModeBar: true,
        modeBarButtonsToRemove: ['select2d', 'lasso2d', 'autoScale2d', 'resetScale2d', 'toggleSpikelines'],
        displaylogo: false,
        modeBarButtons: [
            ['zoom2d', 'pan2d', 'zoomIn2d', 'zoomOut2d', 'resetScale2d'],
            ['toImage']
        ],
        modeBar: {
            orientation: 'v', // Vertical modebar to save horizontal space
            bgcolor: 'rgba(255,255,255,0.9)',
            color: '#666',
            activecolor: '#1f77b4'
        },
        toImageButtonOptions: {
            format: 'png',
            filename: `stratigraphy_${wellName}_${sheetName}`,
            height: 800,
            width: 400,
            scale: 3
        },
        scrollZoom: true
    };
    
    Plotly.newPlot(chartContainer, traces, layout, config).then(() => {
        console.log(`✅ [HabilitacionCharts] Chart created for ${containerId}`);
        
        // Add screen grid overlay for Geo_Real if Hab_Real data exists
        if (sheetName === 'Geo_Real' && typeof habRealData !== 'undefined' && habRealData && habRealData[wellName]) {
            addScreenGridOverlay(containerId, habRealData[wellName], yAxisRange);
        }
    });
    
    // Legend is now handled in updateHabilitacionChart for both single and dual sheet modes
}

function createStratigraphyLegend(uniqueUHs, uhColors, legendContainer) {
    legendContainer.innerHTML = '<h4 class="text-sm font-semibold mb-1">Unidades Hidrogeológicas</h4>';
    
    const legendGrid = document.createElement('div');
    legendGrid.className = 'grid grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-1';
    
    uniqueUHs.forEach(uh => {
        const legendItem = document.createElement('div');
        legendItem.className = 'flex items-center gap-1';
        
        const colorBox = document.createElement('div');
        colorBox.className = 'w-3 h-3 border border-gray-400 flex-shrink-0';
        colorBox.style.backgroundColor = uhColors[uh];
        
        const label = document.createElement('span');
        label.className = 'text-xs truncate';
        label.textContent = uh;
        label.title = uh; // Show full name on hover
        
        legendItem.appendChild(colorBox);
        legendItem.appendChild(label);
        legendGrid.appendChild(legendItem);
    });
    
    legendContainer.appendChild(legendGrid);
}

function clearAllCharts() {
    // Clear all possible chart containers
    const containers = ['hab-chart-container', 'hab-chart-container-numerica', 'hab-chart-container-real', 'hab-obs-sim-chart'];
    containers.forEach(id => {
        const container = document.getElementById(id);
        if (container) {
            container.innerHTML = '';
        }
    });
    
    // Clear legend
    const legendContainer = document.getElementById('hab-legend-container');
    if (legendContainer) {
        legendContainer.innerHTML = '';
    }
    
    // Hide obs vs sim section
    hideObsSimChart();
}

function updateWellFromMap(wellName) {
    const wellSelect = document.getElementById('hab-well-select');
    
    if (wellSelect && wellName) {
        console.log(`🗺️ [HabilitacionCharts] Map clicked on well: ${wellName}`);
        
        // Check if the well exists in our habilitacion data
        let wellExists = false;
        Object.keys(habilitacionData).forEach(sheet => {
            if (habilitacionData[sheet][wellName]) {
                wellExists = true;
            }
        });
        
        if (wellExists) {
            // Update the well selector to trigger the chart update
            console.log(`✅ [HabilitacionCharts] Setting well selector to: ${wellName}`);
            wellSelect.value = wellName;
            
            // Update global well selection
            if (typeof window.GlobalWellManager !== 'undefined') {
                window.GlobalWellManager.setCurrentWell(wellName);
            }
            
            // Update sheets and charts
            updateSheetDropdownForWell(wellName);
            
            console.log(`🗺️ [HabilitacionCharts] Updated to well: ${wellName}`);
        } else {
            // Well not found in habilitacion data - clear selection
            console.log(`⚠️ [HabilitacionCharts] Well ${wellName} not found in habilitacion data, clearing selection`);
            wellSelect.value = '';
            
            // Clear global well selection
            if (typeof window.GlobalWellManager !== 'undefined') {
                window.GlobalWellManager.setCurrentWell(null);
            }
            
            // Clear sheets and charts
            updateSheetDropdownForWell('');
        }
    }
}

// Make this function globally available for map integration
window.updateHabilitacionWell = updateWellFromMap;

// Initialize when the page loads
document.addEventListener('DOMContentLoaded', function() {
    // Wait a bit for other initializations
    setTimeout(initializeHabilitacionTab, 100);
});

// Function to zoom to a specific well on the map
function zoomToWellOnMap(wellName) {
    try {
        // Get the map controller from TabManager
        const mapController = window.TabManager.getMapController();
        if (!mapController || !mapController.map) {
            console.warn('⚠️ [HabilitacionCharts] Map controller not available');
            return;
        }
        
        // Find the well in the wells data
        const well = wells.find(w => w.punto === wellName);
        if (!well) {
            console.warn(`⚠️ [HabilitacionCharts] Well ${wellName} not found in wells data`);
            return;
        }
        
        // Center map on the well with appropriate zoom
        mapController.map.setView([well.lat, well.lon], 14, {
            animate: true,
            duration: 1.0
        });
        
        // Optionally highlight the well marker temporarily
        const marker = mapController.wellMarkers.find(m => m.options.wellData.punto === wellName);
        if (marker) {
            // Flash the marker
            const originalColor = marker.options.color;
            marker.setStyle({ color: '#ff0000', weight: 4 });
            setTimeout(() => {
                marker.setStyle({ color: originalColor, weight: 2 });
            }, 2000);
        }
        
        console.log(`🎯 [HabilitacionCharts] Zoomed to well: ${wellName}`);
    } catch (error) {
        console.error('❌ [HabilitacionCharts] Error zooming to well:', error);
    }
}

// Function to create/update the observado vs simulado chart for Habilitacion tab
function updateHabObsSimChart(wellName, sheetName, selectedSimulation) {
    const obsSimSection = document.getElementById('hab-obs-sim-section');
    const obsSimChart = document.getElementById('hab-obs-sim-chart');
    
    if (!obsSimSection || !obsSimChart) {
        console.warn('⚠️ [HabilitacionCharts] Obs vs sim section not found');
        return;
    }
    
    console.log(`📊 [HabilitacionCharts] Updating obs vs sim chart: well=${wellName}, sheet=${sheetName}, simulation=${selectedSimulation}`);
    
    // Check if we have any data for this well and sheet
    const hasObsData = obsData && obsData[sheetName] && obsData[sheetName][wellName];
    const hasSimData = simData && simData[sheetName] && simData[sheetName][wellName];
    
    console.log(`📊 [HabilitacionCharts] Data availability: obs=${hasObsData}, sim=${hasSimData}`);
    
    if (!hasObsData && !hasSimData) {
        console.warn(`⚠️ [HabilitacionCharts] No data found for ${wellName} in ${sheetName}`);
        obsSimSection.style.display = 'none';
        return;
    }
    
    // Show the section
    obsSimSection.style.display = 'block';
    
    try {
        // Determine which model versions to show
        let modelVersions = [];
        if (selectedSimulation && selectedSimulation !== '' && selectedSimulation !== 'all') {
            modelVersions = [selectedSimulation];
        } else if (selectedSimulation === 'all' && typeof simVersions !== 'undefined') {
            modelVersions = [...simVersions];
        }
        // If no simulation selected, modelVersions will remain empty array - that's fine, 
        // the chart will show only observed data
        
        console.log(`📊 [HabilitacionCharts] Model versions to display: ${JSON.stringify(modelVersions)}`);
        
        // Create the simple chart
        createSimpleObsSimChart(obsSimChart, wellName, sheetName, modelVersions);
        
    } catch (error) {
        console.error('❌ [HabilitacionCharts] Error updating obs vs sim chart:', error);
        obsSimChart.innerHTML = `<div class="text-red-500 p-4 text-center">Error: ${error.message}</div>`;
    }
}

// Function to create a simple obs vs sim chart with full control
function createSimpleObsSimChart(container, wellName, sheetName, modelVersions) {
    console.log(`📊 [HabilitacionCharts] Creating simple obs vs sim chart for ${wellName} in ${sheetName}`);
    console.log(`📊 [HabilitacionCharts] Available obsData sheets:`, Object.keys(obsData || {}));
    console.log(`📊 [HabilitacionCharts] Available simData sheets:`, Object.keys(simData || {}));
    
    try {
        // Clear container completely
        container.innerHTML = '';
        
        // Remove any existing instructions in the parent
        const parentElement = container.parentElement;
        const existingInstructions = parentElement.querySelector('.chart-instructions');
        if (existingInstructions) {
            existingInstructions.remove();
        }
        
        // Prepare data arrays
        const traces = [];
        let hasData = false;
        
        // Add observed data trace
        if (obsData && obsData[sheetName] && obsData[sheetName][wellName]) {
            const obsEntry = obsData[sheetName][wellName];
            console.log(`📊 [HabilitacionCharts] Found observed data: ${obsEntry.fecha?.length || 0} points`);
            console.log(`📊 [HabilitacionCharts] Sample observed dates:`, obsEntry.fecha?.slice(0, 3));
            console.log(`📊 [HabilitacionCharts] Sample observed values:`, obsEntry.valor?.slice(0, 3));
            
            if (obsEntry.fecha && obsEntry.valor && obsEntry.fecha.length > 0) {
                // Convert date strings to proper format for Plotly
                const dates = obsEntry.fecha.map(dateStr => {
                    try {
                        if (typeof dateStr === 'string' && dateStr.includes('-')) {
                            // Parse DD-MM-YYYY or DD-MM-YYYY HH:MM:SS format
                            const parts = dateStr.split(' ');
                            const datePart = parts[0];
                            const [day, month, year] = datePart.split('-').map(Number);
                            
                            if (parts.length > 1) {
                                // Has time part
                                const timePart = parts[1];
                                const [hours, minutes, seconds] = timePart.split(':').map(Number);
                                return new Date(year, month - 1, day, hours || 0, minutes || 0, seconds || 0);
        } else {
                                // Date only
                                return new Date(year, month - 1, day);
                            }
                        } else {
                            // Try parsing as-is
                            return new Date(dateStr);
                        }
                    } catch (error) {
                        console.warn(`⚠️ [HabilitacionCharts] Error parsing date: ${dateStr}`, error);
                        return null;
                    }
                }).filter(date => date !== null);
                
                console.log(`📊 [HabilitacionCharts] Converted ${dates.length} dates successfully`);
                console.log(`📊 [HabilitacionCharts] Sample converted dates:`, dates.slice(0, 3));
                
                if (dates.length > 0) {
                    traces.push({
                        x: dates,
                        y: obsEntry.valor,
                        mode: 'lines+markers',
                        name: 'Observado',
                        line: {
                            color: '#00bcd4',
                            width: 2,
                            dash: 'dash'
                        },
                        marker: {
                            color: '#00bcd4',
                            size: 4
                        }
                    });
                    hasData = true;
                    console.log(`✅ [HabilitacionCharts] Added observed trace with ${dates.length} points`);
                }
            }
        } else {
            console.warn(`⚠️ [HabilitacionCharts] No observed data found for ${wellName} in ${sheetName}`);
            console.log(`📊 [HabilitacionCharts] Available wells in ${sheetName}:`, Object.keys(obsData?.[sheetName] || {}));
        }
        
        // Add simulation traces
        if (simData && simData[sheetName] && simData[sheetName][wellName] && modelVersions.length > 0) {
            const simEntry = simData[sheetName][wellName];
            console.log(`📊 [HabilitacionCharts] Found simulation data for models: ${modelVersions.join(', ')}`);
            console.log(`📊 [HabilitacionCharts] Available sim keys:`, Object.keys(simEntry));
            console.log(`📊 [HabilitacionCharts] Sample sim dates:`, simEntry.fecha?.slice(0, 3));
            
            const colors = ['#ff0000', '#0000ff', '#ff8c00', '#8a2be2', '#228b22'];
            
            modelVersions.forEach((model, index) => {
                if (simEntry[model] && simEntry.fecha) {
                    console.log(`📊 [HabilitacionCharts] Adding ${model}: ${simEntry[model].length} points`);
                    
                    // Convert simulation dates the same way
                    const simDates = simEntry.fecha.map(dateStr => {
                        try {
                            if (typeof dateStr === 'string' && dateStr.includes('-')) {
                                const parts = dateStr.split(' ');
                                const datePart = parts[0];
                                const [day, month, year] = datePart.split('-').map(Number);
                                
                                if (parts.length > 1) {
                                    const timePart = parts[1];
                                    const [hours, minutes, seconds] = timePart.split(':').map(Number);
                                    return new Date(year, month - 1, day, hours || 0, minutes || 0, seconds || 0);
            } else {
                                    return new Date(year, month - 1, day);
                                }
                            } else {
                                return new Date(dateStr);
                            }
                        } catch (error) {
                            console.warn(`⚠️ [HabilitacionCharts] Error parsing sim date: ${dateStr}`, error);
                            return null;
                        }
                    }).filter(date => date !== null);
                    
                    if (simDates.length > 0) {
                        traces.push({
                            x: simDates,
                            y: simEntry[model],
                            mode: 'lines',
                            name: model,
                            line: {
                                color: colors[index % colors.length],
                                width: 2,
                                dash: 'dot'
                            }
                        });
                        hasData = true;
                        console.log(`✅ [HabilitacionCharts] Added simulation trace ${model} with ${simDates.length} points`);
                    }
                }
            });
        } else {
            console.warn(`⚠️ [HabilitacionCharts] No simulation data found for ${wellName} in ${sheetName}`);
            if (simData && simData[sheetName]) {
                console.log(`📊 [HabilitacionCharts] Available sim wells in ${sheetName}:`, Object.keys(simData[sheetName]));
            }
        }
        
        // Check if we have any data to display
        if (!hasData || traces.length === 0) {
            console.warn(`⚠️ [HabilitacionCharts] No traces created - hasData: ${hasData}, traces: ${traces.length}`);
            container.innerHTML = `
                <div class="flex items-center justify-center h-full text-gray-500">
                    <div class="text-center">
                        <div class="text-4xl mb-2">📊</div>
                        <p>No hay datos disponibles para ${wellName} en ${sheetName}</p>
                        <p class="text-xs mt-1">Debug: hasData=${hasData}, traces=${traces.length}</p>
                    </div>
                </div>
            `;
            return;
        }
        
        console.log(`📊 [HabilitacionCharts] Creating chart with ${traces.length} traces`);
        
        // Create layout with minimal margins and no X axis
        const layout = {
            xaxis: {
                visible: false,
                type: 'date'
            },
            yaxis: {
                title: {
                    text: 'Nivel (m)',
                    font: { size: 10 }
                },
                titlefont: { size: 10 },
                tickfont: { size: 9 }
            },
            height: 180,
            margin: {
                l: 50,
                r: 15,
                t: 10,
                b: 10
            },
            showlegend: true,
            legend: {
                x: 1.01,
                y: 1,
                xanchor: 'left',
                font: { size: 9 }
            }
        };
        
        // Configuration
        const config = {
            displayModeBar: false,
            responsive: true
        };
        
        // Create the chart
        Plotly.newPlot(container, traces, layout, config).then(() => {
            console.log('✅ [HabilitacionCharts] Simple obs vs sim chart created successfully');
            
            // Add click event listener
            container.on('plotly_click', function(data) {
                if (data.points && data.points.length > 0) {
                    const clickedPoint = data.points[0];
                    const clickedDate = new Date(clickedPoint.x);
                    const clickedValue = clickedPoint.y;
                    
                    console.log(`🎯 [HabilitacionCharts] Clicked at date: ${clickedDate.toISOString()}, value: ${clickedValue}`);
                    
                    // Add vertical line at clicked position
                    const verticalLine = {
                        type: 'line',
                        x0: clickedDate,
                        x1: clickedDate,
                        y0: 0,
                        y1: 1,
                        yref: 'paper',
                        line: {
                            color: '#ff6600',
                            width: 3,
                            dash: 'solid'
                        },
                        name: 'clicked_date_line'
                    };
                    
                    // Update chart with vertical line (this will replace any existing vertical line)
                    Plotly.relayout(container, {
                        shapes: [verticalLine]
                    }).then(() => {
                        console.log(`📍 [HabilitacionCharts] Added vertical line at ${clickedDate.toLocaleDateString('es-ES')}`);
                    }).catch(error => {
                        console.error('❌ [HabilitacionCharts] Error adding vertical line:', error);
                    });
                    
                    // Update reference lines in geological charts
                    updateReferenceLines(wellName, sheetName, modelVersions, clickedDate);
                }
            });
            
        }).catch(error => {
            console.error('❌ [HabilitacionCharts] Error creating chart:', error);
            container.innerHTML = `<div class="text-red-500 p-4">Error creando gráfico: ${error.message}</div>`;
        });
        
    } catch (error) {
        console.error('❌ [HabilitacionCharts] Error in createSimpleObsSimChart:', error);
        container.innerHTML = `<div class="text-red-500 p-4">Error: ${error.message}</div>`;
    }
}

// Function to hide the obs vs sim chart
function hideObsSimChart() {
    const obsSimSection = document.getElementById('hab-obs-sim-section');
    if (obsSimSection) {
        obsSimSection.style.display = 'none';
    }
}

// Function to update reference lines based on clicked date
function updateReferenceLines(wellName, sheetName, modelVersions, targetDate) {
    console.log(`🎯 [HabilitacionCharts] Updating reference lines for ${wellName} at ${targetDate.toISOString()}`);
    console.log(`🎯 [HabilitacionCharts] Models to process:`, modelVersions);
    
    // Reset reference lines
    currentReferenceLines = {
        observed: null,
        simulated: []
    };
    
    // Get observed data intersection
    if (obsData && obsData[sheetName] && obsData[sheetName][wellName]) {
        const obsEntry = obsData[sheetName][wellName];
        console.log(`🎯 [HabilitacionCharts] Processing observed data with ${obsEntry.fecha?.length} points`);
        
        const obsValue = interpolateValueAtDate(obsEntry.fecha, obsEntry.valor, targetDate);
        if (obsValue !== null) {
            currentReferenceLines.observed = obsValue;
            console.log(`📊 [HabilitacionCharts] Observed intersection: ${obsValue.toFixed(2)}m`);
        } else {
            console.warn(`⚠️ [HabilitacionCharts] Could not interpolate observed value at ${targetDate.toISOString()}`);
        }
    } else {
        console.warn(`⚠️ [HabilitacionCharts] No observed data found for ${wellName} in ${sheetName}`);
    }
    
    // Get simulated data intersections
    if (simData && simData[sheetName] && simData[sheetName][wellName] && modelVersions.length > 0) {
        const simEntry = simData[sheetName][wellName];
        console.log(`🎯 [HabilitacionCharts] Processing simulation data for models: ${modelVersions.join(', ')}`);
        
        modelVersions.forEach(model => {
            if (simEntry[model]) {
                console.log(`🎯 [HabilitacionCharts] Processing model ${model} with ${simEntry[model].length} points`);
                
                const simValue = interpolateValueAtDate(simEntry.fecha, simEntry[model], targetDate);
                if (simValue !== null) {
                    currentReferenceLines.simulated.push({
                        model: model,
                        value: simValue
                    });
                    console.log(`📊 [HabilitacionCharts] ${model} intersection: ${simValue.toFixed(2)}m`);
                } else {
                    console.warn(`⚠️ [HabilitacionCharts] Could not interpolate ${model} value at ${targetDate.toISOString()}`);
                }
            } else {
                console.warn(`⚠️ [HabilitacionCharts] No data found for model ${model}`);
            }
        });
    } else {
        console.warn(`⚠️ [HabilitacionCharts] No simulation data found for ${wellName} in ${sheetName}`);
    }
    
    console.log(`🎯 [HabilitacionCharts] Final reference lines:`, currentReferenceLines);
    
    // Add reference lines directly to existing charts (don't recreate them)
    console.log(`🎯 [HabilitacionCharts] Adding reference lines directly to existing charts`);
    
    // Check which chart containers exist and add lines to them
    const chartContainers = [
        'hab-chart-container-numerica',
        'hab-chart-container-real', 
        'hab-chart-container'  // Single chart mode
    ];
    
    chartContainers.forEach(containerId => {
        const container = document.getElementById(containerId);
        if (container && container._fullLayout) {
            console.log(`🎯 [HabilitacionCharts] Adding reference lines to: ${containerId}`);
            addReferenceLinesToChart(containerId);
        } else if (container) {
            console.log(`⚠️ [HabilitacionCharts] Container ${containerId} exists but not ready`);
        }
    });
}

// Function to calculate intersections at the vertical line position (legacy function)
function calculateIntersectionsAndUpdate(wellName, sheetName, modelVersions, targetDate) {
    // Redirect to new function
    updateReferenceLines(wellName, sheetName, modelVersions, targetDate);
}

// Function to interpolate a value at a specific date
function interpolateValueAtDate(dates, values, targetDate) {
    if (!dates || !values || dates.length !== values.length || dates.length === 0) {
        return null;
    }
    
    try {
        // Convert dates to Date objects and target to timestamp
        const targetTime = targetDate.getTime();
        const dateObjects = dates.map(d => {
            if (d.includes(' ')) {
                // Parse datetime format (dd-mm-yyyy hh:mm:ss)
                const [datePart, timePart] = d.split(' ');
                const [day, month, year] = datePart.split('-').map(Number);
                const [hours, minutes, seconds] = timePart.split(':').map(Number);
                return new Date(year, month - 1, day, hours, minutes, seconds);
            } else {
                // Parse date format (dd-mm-yyyy)
                const [day, month, year] = d.split('-').map(Number);
                return new Date(year, month - 1, day);
            }
        });
        
        const timestamps = dateObjects.map(d => d.getTime());
        
        // Find the closest dates
        let leftIndex = -1;
        let rightIndex = -1;
        
        for (let i = 0; i < timestamps.length; i++) {
            if (timestamps[i] <= targetTime) {
                leftIndex = i;
            }
            if (timestamps[i] >= targetTime && rightIndex === -1) {
                rightIndex = i;
                break;
            }
        }
        
        // If exact match
        if (leftIndex === rightIndex && leftIndex !== -1) {
            return parseFloat(values[leftIndex]);
        }
        
        // If we need to interpolate
        if (leftIndex !== -1 && rightIndex !== -1 && leftIndex !== rightIndex) {
            const leftTime = timestamps[leftIndex];
            const rightTime = timestamps[rightIndex];
            const leftValue = parseFloat(values[leftIndex]);
            const rightValue = parseFloat(values[rightIndex]);
            
            if (isNaN(leftValue) || isNaN(rightValue)) {
                return null;
            }
            
            // Linear interpolation
            const ratio = (targetTime - leftTime) / (rightTime - leftTime);
            const interpolatedValue = leftValue + ratio * (rightValue - leftValue);
            
            return interpolatedValue;
        }
        
        // If only one side available, use closest value
        if (leftIndex !== -1) {
            return parseFloat(values[leftIndex]);
        }
        if (rightIndex !== -1) {
            return parseFloat(values[rightIndex]);
        }
        
        return null;
    } catch (error) {
        console.error('❌ [HabilitacionCharts] Error interpolating value:', error);
        return null;
    }
}

// Function to add horizontal reference lines to a habilitacion chart
function addReferenceLinesToChart(containerId) {
    console.log(`📍 [HabilitacionCharts] addReferenceLinesToChart called for: ${containerId}`);
    console.log(`📍 [HabilitacionCharts] Current reference lines:`, currentReferenceLines);
    
    if (!currentReferenceLines.observed && currentReferenceLines.simulated.length === 0) {
        console.log(`📍 [HabilitacionCharts] No reference lines to add`);
        return; // No reference lines to add
    }
    
    const chartDiv = document.getElementById(containerId);
    if (!chartDiv) {
        console.warn(`⚠️ [HabilitacionCharts] Chart container not found: ${containerId}`);
        return;
    }
    
    if (!chartDiv._fullLayout) {
        console.warn(`⚠️ [HabilitacionCharts] Chart layout not ready for: ${containerId}`);
        return;
    }
    
    console.log(`📍 [HabilitacionCharts] Adding reference lines to: ${containerId}`);
    
    // Get the chart's Y-axis range
    const yAxisRange = chartDiv._fullLayout.yaxis.range;
    const minY = Math.min(yAxisRange[0], yAxisRange[1]);
    const maxY = Math.max(yAxisRange[0], yAxisRange[1]);
    
    console.log(`📍 [HabilitacionCharts] Chart Y-axis range: ${minY.toFixed(1)} to ${maxY.toFixed(1)}`);
    
    const shapes = [];
    const annotations = [];
    
    // Function to check if value is within range and add appropriate annotation
    const addReferenceItem = (value, color, label, dashType = 'dash') => {
        if (value >= minY && value <= maxY) {
            // Value is within range - add the line
            console.log(`📍 [HabilitacionCharts] Adding line for ${label} at: ${value.toFixed(1)}m (within range)`);
            
            shapes.push({
                type: 'line',
                x0: -1,
                x1: 1,
                y0: value,
                y1: value,
                line: {
                    color: color,
                    width: 3,
                    dash: dashType
                },
                name: `ref_${label.replace(/\s+/g, '_')}`
            });
            
            annotations.push({
                x: 0.85,
                y: value,
                text: `${label}: ${value.toFixed(1)}m`,
                showarrow: false,
                font: {
                    color: color,
                    size: 11,
                    family: 'Arial, sans-serif'
                },
                bgcolor: 'rgba(255,255,255,0.9)',
                bordercolor: color,
                borderwidth: 1,
                borderpad: 3
            });
        } else {
            // Value is outside range - add text indicator
            const isAbove = value > maxY;
            const indicatorY = isAbove ? maxY - (maxY - minY) * 0.05 : minY + (maxY - minY) * 0.05;
            const arrowSymbol = isAbove ? '⬆️' : '⬇️';
            const positionText = isAbove ? 'arriba' : 'abajo';
            
            console.log(`📍 [HabilitacionCharts] ${label} at ${value.toFixed(1)}m is ${positionText} del rango visible`);
            
            annotations.push({
                x: 0.5,
                y: indicatorY,
                text: `${arrowSymbol} ${label}: ${value.toFixed(1)}m<br>(${positionText} del rango visible)`,
                showarrow: false,
                font: {
                    color: color,
                    size: 10,
                    family: 'Arial, sans-serif'
                },
                bgcolor: 'rgba(255,255,255,0.95)',
                bordercolor: color,
                borderwidth: 2,
                borderpad: 5,
                xanchor: 'center',
                yanchor: 'middle'
            });
        }
    };
    
    // Add observed reference line
    if (currentReferenceLines.observed !== null) {
        const obsValue = currentReferenceLines.observed;
        addReferenceItem(obsValue, '#00bcd4', 'Obs', 'dash');
    }
    
    // Add simulated reference lines
    currentReferenceLines.simulated.forEach((simData, index) => {
        const colors = ['#ff0000', '#0000ff', '#ff8c00', '#8a2be2', '#228b22'];
        const color = colors[index % colors.length];
        
        addReferenceItem(simData.value, color, simData.model, 'dot');
        
        // Adjust Y position for multiple out-of-range annotations
        if (annotations.length > 1) {
            const lastAnnotation = annotations[annotations.length - 1];
            if (!shapes.find(s => s.y0 === simData.value)) { // If this was an out-of-range annotation
                lastAnnotation.yshift = index * 25; // Offset multiple out-of-range annotations
            }
        }
    });
    
    // Update the chart with reference lines and annotations
    if (shapes.length > 0 || annotations.length > 0) {
        try {
            console.log(`📍 [HabilitacionCharts] Applying ${shapes.length} shapes and ${annotations.length} annotations to ${containerId}`);
            
            Plotly.relayout(chartDiv, {
                shapes: shapes,
                annotations: annotations
            }).then(() => {
                console.log(`✅ [HabilitacionCharts] Successfully added ${shapes.length} shapes and ${annotations.length} annotations to ${containerId}`);
            }).catch(error => {
                console.error(`❌ [HabilitacionCharts] Error in Plotly.relayout for ${containerId}:`, error);
            });
            
        } catch (error) {
            console.error('❌ [HabilitacionCharts] Error adding reference lines:', error);
        }
    } else {
        console.warn(`⚠️ [HabilitacionCharts] No shapes or annotations generated for ${containerId}`);
    }
}

// Function to update sheet dropdown based on selected well
function updateSheetDropdownForWell(selectedWell) {
    const sheetSelect = document.getElementById('hab-sheet-select');
    if (!sheetSelect) return;
    
    // Clear existing options except the first one
    sheetSelect.innerHTML = '<option value="">Seleccionar hoja...</option>';
    
    if (!selectedWell) {
        // If no well selected, show all available sheets
        const availableSheets = new Set();
        
        if (typeof obsData !== 'undefined' && obsData) {
            Object.keys(obsData).forEach(sheet => availableSheets.add(sheet));
        }
        
        if (typeof simData !== 'undefined' && simData) {
            Object.keys(simData).forEach(sheet => availableSheets.add(sheet));
        }
        
        const sortedSheets = Array.from(availableSheets).sort();
        sortedSheets.forEach(sheetName => {
            const option = document.createElement('option');
            option.value = sheetName;
            option.textContent = sheetName;
            sheetSelect.appendChild(option);
        });
        
        // Clear charts when no well selected
        clearAllCharts();
    } else {
        // Show only sheets where this well has data
        const wellSheets = new Set();
        
        if (typeof obsData !== 'undefined' && obsData) {
            Object.keys(obsData).forEach(sheet => {
                if (obsData[sheet][selectedWell]) {
                    wellSheets.add(sheet);
                }
            });
        }
        
        if (typeof simData !== 'undefined' && simData) {
            Object.keys(simData).forEach(sheet => {
                if (simData[sheet][selectedWell]) {
                    wellSheets.add(sheet);
                }
            });
        }
        
        const sortedWellSheets = Array.from(wellSheets).sort();
        console.log(`📊 [HabilitacionCharts] Well ${selectedWell} has data in sheets:`, sortedWellSheets);
        
        sortedWellSheets.forEach(sheetName => {
            const option = document.createElement('option');
            option.value = sheetName;
            option.textContent = sheetName;
            sheetSelect.appendChild(option);
        });
        
        // Auto-select first available sheet
        if (sortedWellSheets.length > 0) {
            sheetSelect.value = sortedWellSheets[0];
        }
        
        // Update the charts for the selected well
        updateHabilitacionChart();
    }
}

// Function to add screen grid overlay for Hab_Real data
function addScreenGridOverlay(containerId, screenData, yAxisRange) {
    console.log(`🔧 [HabilitacionCharts] Adding screen grid overlay to ${containerId}`);
    console.log(`🔧 [HabilitacionCharts] Screen data:`, screenData);
    
    if (!screenData.Inicio || !screenData.Fin || screenData.Inicio.length === 0) {
        console.log(`⚠️ [HabilitacionCharts] No screen data available for overlay`);
        return;
    }
    
    const gridTraces = [];
    
    // Create grid pattern for each screen interval
    screenData.Inicio.forEach((inicio, index) => {
        const fin = screenData.Fin[index];
        
        // Create horizontal lines to form a grid pattern
        const gridSpacing = Math.max(1, Math.abs(inicio - fin) / 10); // 10 lines per interval
        const gridLines = [];
        
        // Generate horizontal grid lines within the screen interval
        // Use same X range as well stratigraphy (-0.4 to 0.4)
        for (let depth = Math.min(inicio, fin); depth <= Math.max(inicio, fin); depth += gridSpacing) {
            gridLines.push({
                x: [-0.4, 0.4],
                y: [depth, depth],
                mode: 'lines',
                line: {
                    color: 'rgba(0, 0, 0, 0.7)', // Black color for screens
                    width: 1.5,
                    dash: 'dot'
                },
                showlegend: false,
                hoverinfo: 'skip'
            });
        }
        
        // Add vertical lines to complete the grid pattern
        const numVerticalLines = 8; // More lines for better grid effect
        for (let i = 0; i <= numVerticalLines; i++) {
            const x = -0.4 + (i * 0.8 / numVerticalLines); // Full range from -0.4 to 0.4
            gridLines.push({
                x: [x, x],
                y: [Math.min(inicio, fin), Math.max(inicio, fin)],
                mode: 'lines',
                line: {
                    color: 'rgba(0, 0, 0, 0.7)', // Black color
                    width: 1.5,
                    dash: 'dot'
                },
                showlegend: false,
                hoverinfo: 'skip'
            });
        }
        
        // Add border for the screen interval
        gridLines.push({
            x: [-0.4, 0.4, 0.4, -0.4, -0.4], // Same X range as well
            y: [fin, fin, inicio, inicio, fin],
            mode: 'lines',
            line: {
                color: 'rgba(0, 0, 0, 0.9)', // Solid black border
                width: 3 // Thicker border
            },
            fill: 'none',
            showlegend: false,
            hoverinfo: 'text',
            text: `Criba: ${Math.max(inicio, fin).toFixed(1)}m - ${Math.min(inicio, fin).toFixed(1)}m<br>Longitud: ${Math.abs(inicio - fin).toFixed(1)}m`,
            name: 'Criba'
        });
        
        gridTraces.push(...gridLines);
    });
    
    // Add all grid traces to the existing plot
    if (gridTraces.length > 0) {
        Plotly.addTraces(containerId, gridTraces).then(() => {
            console.log(`✅ [HabilitacionCharts] Screen grid overlay added to ${containerId} with ${screenData.Inicio.length} intervals`);
        }).catch(error => {
            console.error(`❌ [HabilitacionCharts] Error adding screen grid overlay:`, error);
        });
    }
} 