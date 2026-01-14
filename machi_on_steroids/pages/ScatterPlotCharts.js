/**
 * ScatterPlotCharts.js
 * Creates and manages the content for the Scatter Plot (45-degree) tab
 * This shows the correlation between observed and simulated values
 */

// Store scatter plot state
let scatterState = {
    selectedSheet: '',
    selectedWell: '',
    modelVersion: '',
    nrmseValue: null,
    rmse: null,
    rmseMode: false,  // Track RMSE visualization mode
    rmseDisplayMode: 'color', // Track RMSE display mode: 'color', 'size', or 'both'
    wellRMSEValues: {}, // Store RMSE values per well
    groupVisibility: {}, // Track which groups/traces are visible/hidden
    groupRMSEValues: {} // Store RMSE values per group
};

// Make scatterState globally accessible
window.scatterState = scatterState;

// Define function to be called from TabManager
function ScatterPlotCharts(container, mapController) {
    console.log('🎯 [ScatterPlot] Initializing Scatter Plot Charts module');
    
    // Store mapController globally for access in event handlers
    window.scatterPlotMapController = mapController;
    
    // Debug logging
    console.log('🔗 [ScatterPlot] MapController stored globally:', {
        hasMapController: typeof mapController !== 'undefined',
        hasZoomMethod: mapController && typeof mapController.zoomToWell === 'function',
        globalRef: typeof window.scatterPlotMapController !== 'undefined'
    });
    
    // Create side panel HTML structure
    container.innerHTML = `
        <!-- Modern Controls Panel -->
        <div class="bg-white border border-gray-200 p-4 space-y-4 rounded-xl shadow-lg">
            <!-- Selection Row - Reordered -->
            <div class="grid grid-cols-1 md:grid-cols-3 gap-3">
                <!-- Sheet Selector -->
                <div class="space-y-1">
                    <label for="scatter-sheet-selector" class="block text-sm font-semibold text-gray-700 flex items-center">
                        <svg class="w-4 h-4 mr-2 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"></path>
                        </svg>
                        Hoja de Datos
                    </label>
                    <select id="scatter-sheet-selector" class="w-full px-3 py-2 border-2 border-gray-200 rounded-lg focus:border-blue-500 focus:ring-1 focus:ring-blue-200 transition-all duration-200 bg-white shadow-sm hover:border-gray-300">
                        <option value="">-- Selecciona una hoja --</option>
                    </select>
                </div>
                
                <!-- Model Version Selector - Moved to middle -->
                <div class="space-y-1">
                    <label for="scatter-model-version" class="block text-sm font-semibold text-gray-700 flex items-center">
                        <svg class="w-4 h-4 mr-2 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"></path>
                        </svg>
                                                    Simulación
                    </label>
                    <select id="scatter-model-version" class="w-full px-3 py-2 border-2 border-gray-200 rounded-lg focus:border-purple-500 focus:ring-1 focus:ring-purple-200 transition-all duration-200 bg-white shadow-sm hover:border-gray-300">
                        <option value="">-- Selecciona versión --</option>
                    </select>
                </div>
                
                <!-- Well Selector - Moved to right -->
                <div class="space-y-1">
                    <label for="scatter-well-selector" class="block text-sm font-semibold text-gray-700 flex items-center">
                        <svg class="w-4 h-4 mr-2 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"></path>
                            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z"></path>
                        </svg>
                        Pozo
                    </label>
                    <select id="scatter-well-selector" class="w-full px-3 py-2 border-2 border-gray-200 rounded-lg focus:border-green-500 focus:ring-1 focus:ring-green-200 transition-all duration-200 bg-white shadow-sm hover:border-gray-300" disabled>
                        <option value="">-- Selecciona un pozo --</option>
                    </select>
                </div>
            </div>
        </div>
        
        <!-- Statistics and RMSE Combined Row -->
        <div class="bg-white border border-gray-200 p-3 rounded-xl shadow-lg" id="statistics-box">
            <div class="flex items-start space-x-4">
                <!-- Statistics Section - 9/10 width -->
                <div class="flex-1">
                    <div class="bg-gradient-to-r from-gray-50 to-blue-50 p-3 rounded-lg border border-gray-200">
                        <h3 class="text-sm font-semibold text-gray-800 mb-2 flex items-center">
                            <svg class="w-4 h-4 mr-2 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 00-2-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v4"></path>
                            </svg>
                            Estadísticas de Análisis
                        </h3>
                        <div class="text-sm text-gray-600">
                            Selecciona datos para ver estadísticas detalladas
                        </div>
                    </div>
                </div>
                
                <!-- RMSE Toggle and Export - 1/10 width, very compact -->
                <div class="w-20 flex-shrink-0 space-y-2">
                    <div class="bg-gradient-to-b from-yellow-50 to-orange-50 p-2 rounded-lg border border-yellow-200 text-center">
                        <div class="mb-1">
                            <svg class="w-4 h-4 text-yellow-600 mx-auto" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-1.447-.894L15 4m0 13V4m-6 3l6-3"></path>
                            </svg>
                        </div>
                        <div class="text-xs font-semibold text-gray-800 mb-1">RMSE</div>
                        <label class="relative inline-flex items-center cursor-pointer">
                            <input type="checkbox" id="rmse-visualization-toggle" class="sr-only peer">
                            <div class="w-7 h-4 bg-gray-200 peer-focus:outline-none peer-focus:ring-2 peer-focus:ring-yellow-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[1px] after:left-[1px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-3 after:w-3 after:transition-all peer-checked:bg-yellow-500"></div>
                        </label>
                    </div>
                    
                    <!-- Export Button -->
                    <div class="bg-gradient-to-b from-green-50 to-emerald-50 p-2 rounded-lg border border-green-200 text-center">
                        <button id="export-stats-btn" class="w-full bg-green-500 hover:bg-green-600 text-white text-xs font-semibold py-1 px-2 rounded transition-colors duration-200 flex items-center justify-center space-x-1" title="Exportar estadísticas a CSV">
                            <svg class="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"></path>
                            </svg>
                            <span>Export</span>
                        </button>
                    </div>
                </div>
            </div>
        </div>
        
        <!-- Chart Container - Priority to the chart -->
        <div id="scatter-chart-container" class="bg-white border border-gray-200 rounded-xl shadow-lg overflow-hidden" style="min-height: 600px;">
            <div class="flex items-center justify-center h-96 text-gray-500">
                <div class="text-center space-y-3">
                    <svg class="w-16 h-16 mx-auto text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 00-2-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v4"></path>
                    </svg>
                    <div>
                        <p class="font-medium">Listo para generar tu gráfico</p>
                        <p class="text-sm">Selecciona una hoja, modelo y pozo para comenzar</p>
                    </div>
                </div>
            </div>
        </div>
    `;
    
    // Get form elements
    const sheetSelector = document.getElementById('scatter-sheet-selector');
    const wellSelector = document.getElementById('scatter-well-selector');
    const modelVersionSelector = document.getElementById('scatter-model-version');
    const rmseToggle = document.getElementById('rmse-visualization-toggle');
    const exportStatsBtn = document.getElementById('export-stats-btn');
    
    console.log('📋 [ScatterPlot] Setting up form elements and populating options');
    
    // Populate sheet selector with all available sheets
    populateSheetOptions(sheetSelector);
    
    // Populate model version selector
    populateModelVersionOptions(modelVersionSelector, simVersions);
    
    // Restore previous state if it exists
    if (scatterState.selectedSheet) {
        console.log(`🔄 [ScatterPlot] Restoring previous state: Sheet="${scatterState.selectedSheet}", Well="${scatterState.selectedWell}", Model="${scatterState.modelVersion}"`);
        sheetSelector.value = scatterState.selectedSheet;
        updateAvailableWells(scatterState.selectedSheet);
        
        if (scatterState.selectedWell) {
            wellSelector.value = scatterState.selectedWell;
        }
        
        if (scatterState.modelVersion) {
            modelVersionSelector.value = scatterState.modelVersion;
        }
        
        // Update scatter plot with restored state
        updateScatterPlot();
    }
    
    // Sheet selector event
    sheetSelector.addEventListener('change', (e) => {
        const sheetName = e.target.value;
        console.log(`📊 [ScatterPlot] Sheet selection changed: "${sheetName}"`);
        
        scatterState.selectedSheet = sheetName;
        scatterState.selectedWell = ''; // Reset well selection
        
        // Reset RMSE values when changing sheets
        scatterState.wellRMSEValues = {};
        console.log('🔄 [ScatterPlot] Reset RMSE values due to sheet change');
        
        // Enable/disable and update well selector
        if (sheetName) {
            wellSelector.disabled = false;
            updateAvailableWells(sheetName);
            
            // Auto-update scatter plot if "All Wells" is selected and model version is available
            if (scatterState.selectedWell === 'all' && scatterState.modelVersion) {
                console.log('🔄 [ScatterPlot] Auto-updating scatter plot for "All Wells" after sheet change');
                updateScatterPlot();
            }
        } else {
            wellSelector.disabled = true;
            wellSelector.innerHTML = '<option value="">-- Select Well --</option>';
            document.getElementById('scatter-chart-container').innerHTML = 
                '<div class="text-center p-4 text-gray-500">Select a sheet and well to display scatter plot</div>';
            console.log('⚠️ [ScatterPlot] No sheet selected, disabled well selector');
        }
    });

    // Well selector event
    wellSelector.addEventListener('change', (e) => {
        const wellName = e.target.value;
        console.log(`🏗️ [ScatterPlot] Well selection changed: "${wellName || 'None'}"`);
        
        // Update state
        scatterState.selectedWell = wellName;
        
        // Update global well selection (but not for "all" selection)
        if (typeof window.GlobalWellManager !== 'undefined' && wellName !== 'all') {
            window.GlobalWellManager.setCurrentWell(wellName === '' ? null : wellName);
        }
        
        if (wellName) {
            console.log(`🗺️ [ScatterPlot] Panning map to well: ${wellName}`);
            // Pan the map to the selected well (only for specific wells, not "all")
            if (wellName !== 'all') {
                mapController.panToWell(wellName);
            }
            updateScatterPlot();
        } else {
            document.getElementById('scatter-chart-container').innerHTML = 
                '<div class="text-center p-4 text-gray-500">Select a well to display scatter plot</div>';
            console.log('⚠️ [ScatterPlot] No well selected, showing placeholder message');
        }
    });
    
    // Register listener for global well changes from other tabs
    if (typeof window.GlobalWellManager !== 'undefined') {
        window.GlobalWellManager.addWellSelectionListener((wellName) => {
            // Only update if different from current selection to avoid loops
            // Also check that we're not currently showing "all" wells
            if (wellSelector.value !== (wellName || '') && wellSelector.value !== 'all') {
                console.log(`🔄 [ScatterPlotCharts] Syncing well selection from global: ${wellName}`);
                wellSelector.value = wellName || '';
                scatterState.selectedWell = wellName || '';
                
                if (wellName) {
                    updateScatterPlot();
                } else {
                    document.getElementById('scatter-chart-container').innerHTML = 
                        '<div class="text-center p-4 text-gray-500">Select a well to display scatter plot</div>';
                }
            }
        });
    }
    
    // Model version selector event
    modelVersionSelector.addEventListener('change', (e) => {
        const modelVersion = e.target.value;
        console.log(`🔧 [ScatterPlot] Model version changed: "${modelVersion}"`);
        
        scatterState.modelVersion = modelVersion;
        
        // Reset RMSE values when model version changes
        scatterState.wellRMSEValues = {};
        console.log('🔄 [ScatterPlot] Reset RMSE values due to model version change');
        
        // Clear any RMSE summary
        const summaryDiv = document.getElementById('rmse-summary');
        if (summaryDiv) {
            summaryDiv.innerHTML = '';
        }
        
        // Update the scatter plot
        updateScatterPlot();
        
        // If in RMSE mode, recalculate RMSE for all wells to update the map
        if (scatterState.rmseMode && scatterState.selectedWell && scatterState.selectedSheet) {
            console.log('📊 [ScatterPlot] Recalculating RMSE values for map update (RMSE mode active)');
            // For "all wells" selection, this is handled in updateScatterPlot
            // For single well, we need to also update all wells for map context
            if (scatterState.selectedWell !== 'all') {
                calculateRMSEPerWell(scatterState.selectedSheet, scatterState.modelVersion);
            }
        }
    });
    
    // RMSE visualization toggle event
    rmseToggle.addEventListener('change', (e) => {
        const isRMSEMode = e.target.checked;
        scatterState.rmseMode = isRMSEMode;
        console.log(`🎨 [ScatterPlot] RMSE visualization mode ${isRMSEMode ? 'ENABLED' : 'DISABLED'}`);
        
        // When enabling RMSE mode, make sure we have RMSE values for all wells
        if (scatterState.rmseMode && scatterState.selectedSheet && scatterState.modelVersion) {
            console.log('📊 [ScatterPlot] Calculating RMSE values for all wells (RMSE mode enabled)');
            calculateRMSEPerWell(scatterState.selectedSheet, scatterState.modelVersion);
        }
        
        // Toggle RMSE visualization mode on the map
        if (mapController && typeof mapController.toggleRMSEMode === 'function') {
            console.log(`🗺️ [ScatterPlot] Updating map RMSE visualization mode: ${isRMSEMode}`);
            mapController.toggleRMSEMode(scatterState.rmseMode, scatterState.rmseDisplayMode);
        }
        
        // When disabling RMSE mode, restore visibility of all wells in the current sheet
        if (!isRMSEMode && scatterState.selectedSheet && mapController.wellMarkers) {
            console.log('🔄 [ScatterPlot] RMSE mode disabled - restoring visibility of all wells in current sheet');
            
            // Get all wells that are in this sheet
            const wellsInSheet = scatterData[scatterState.selectedSheet] ? 
                Object.keys(scatterData[scatterState.selectedSheet]).filter(key => key !== '_metadata') : [];
            
            let restoredWells = 0;
            Object.keys(mapController.wellMarkers).forEach(wellName => {
                const marker = mapController.wellMarkers[wellName];
                if (marker && marker.getElement()) {
                    // If well is in this sheet, make it visible
                    if (wellsInSheet.includes(wellName)) {
                        marker.getElement().style.display = '';
                        restoredWells++;
                    }
                }
            });
            
            console.log(`🔄 [ScatterPlot] Restored visibility for ${restoredWells} wells in sheet "${scatterState.selectedSheet}"`);
        }
    });
    
    // Export statistics button event
    exportStatsBtn.addEventListener('click', () => {
        console.log('📤 [ScatterPlot] Export button clicked');
        exportStatisticsToCSV();
    });
    
    // Statistics info button event (delegated event listener)
    document.addEventListener('click', (e) => {
        if (e.target.closest('#stats-info-btn')) {
            console.log('ℹ️ [ScatterPlot] Statistics info button clicked');
            showStatisticsInfoModal();
        }
    });
    
    // Click event for map markers
    if (mapController.wellMarkers) {
        console.log(`🖱️ [ScatterPlot] Setting up click events for ${Object.keys(mapController.wellMarkers).length} map markers`);
        Object.entries(mapController.wellMarkers).forEach(([wellName, marker]) => {
            marker.on('click', () => {
                if (window.TabManager.getActiveTab() === 'scatter-plot' && !wellSelector.disabled) {
                    // Only update if the well exists in the current sheet
                    if (wellSelector.querySelector(`option[value="${wellName}"]`)) {
                        console.log(`🖱️ [ScatterPlot] Map marker clicked: ${wellName} - updating selection`);
                        wellSelector.value = wellName;
                        scatterState.selectedWell = wellName;
                        
                        // Update global well selection
                        if (typeof window.GlobalWellManager !== 'undefined') {
                            window.GlobalWellManager.setCurrentWell(wellName);
                        }
                        
                        updateScatterPlot();
                    } else {
                        console.log(`⚠️ [ScatterPlot] Map marker clicked: ${wellName} - not available in current sheet`);
                    }
                }
            });
        });
    }
    
    // Set initial charts container height
    adjustChartContainerHeight();
    
    // Handle resize events to adjust chart area
    window.addEventListener('resize', () => {
        adjustChartContainerHeight();
    });
    
    // Set RMSE toggle to match state
    rmseToggle.checked = scatterState.rmseMode;
    if (scatterState.rmseMode && mapController && typeof mapController.toggleRMSEMode === 'function') {
        console.log('🎨 [ScatterPlot] Restoring RMSE mode on map');
        mapController.toggleRMSEMode(true, scatterState.rmseDisplayMode);
    }
    
    // Configure tab change listener to handle activation/deactivation of RMSE mode
    // We want to automatically disable RMSE mode when navigating away from scatter plot tab
    const originalActivateTab = window.TabManager.activateTab;
    if (typeof originalActivateTab === 'function' && !window.tabListenerConfigured) {
        console.log('🔧 [ScatterPlot] Setting up tab change listener for RMSE mode management');
        window.TabManager.activateTab = function(tabId) {
            const wasScatterPlot = window.TabManager.getActiveTab() === 'scatter-plot';
            const willBeScatterPlot = tabId === 'scatter-plot';
            
            // Call original function
            originalActivateTab(tabId);
            
            // Handle RMSE mode toggling
            if (wasScatterPlot && !willBeScatterPlot) {
                console.log('🚪 [ScatterPlot] Leaving scatter plot tab - disabling RMSE mode on map');
                // Leaving scatter plot tab, disable RMSE mode
                if (mapController && typeof mapController.toggleRMSEMode === 'function') {
                    mapController.toggleRMSEMode(false, scatterState.rmseDisplayMode);
                }
            } else if (!wasScatterPlot && willBeScatterPlot) {
                console.log('🚪 [ScatterPlot] Entering scatter plot tab - checking RMSE mode state');
                
                // Force chart resize to fix shrinking issue
                setTimeout(() => {
                    forceChartResize();
                }, 200);
                
                // Re-enable well selector when returning to scatter plot tab
                const wellSelector = document.getElementById('scatter-well-selector');
                if (wellSelector && scatterState.selectedSheet) {
                    wellSelector.disabled = false;
                    console.log('🔓 [ScatterPlot] Re-enabled well selector on tab return');
                    
                    // Ensure the selector has the correct options
                    if (wellSelector.children.length === 0 || wellSelector.children.length === 1) {
                        console.log('🔄 [ScatterPlot] Rebuilding well selector options');
                        updateAvailableWells(scatterState.selectedSheet);
                    }
                }
                
                // Entering scatter plot tab
                if (scatterState.rmseMode && scatterState.selectedSheet && scatterState.modelVersion) {
                    console.log('📊 [ScatterPlot] Recalculating RMSE values and restoring RMSE mode');
                    // Recalculate RMSE values to ensure they're up-to-date
                    calculateRMSEPerWell(scatterState.selectedSheet, scatterState.modelVersion);
                    
                    // Then restore RMSE mode
                    if (mapController && typeof mapController.toggleRMSEMode === 'function') {
                        mapController.toggleRMSEMode(scatterState.rmseMode, scatterState.rmseDisplayMode);
                    }
                }
            }
        };
        
        window.tabListenerConfigured = true;
    }
    
    console.log('✅ [ScatterPlot] Scatter Plot Charts module initialization complete');
}

/**
 * Populates the sheet selector with all available sheets
 */
function populateSheetOptions(selector) {
    console.log('📋 [ScatterPlot] Populating sheet selector options');
    
    // Get unique sheets from obsData
    const sheets = Object.keys(obsData).sort();
    console.log(`📊 [ScatterPlot] Found ${sheets.length} available sheets: [${sheets.join(', ')}]`);
    
    // Add options
    sheets.forEach(sheet => {
        const option = document.createElement('option');
        option.value = sheet;
        option.textContent = sheet;
        selector.appendChild(option);
    });
    
    console.log('✅ [ScatterPlot] Sheet selector populated successfully');
}

/**
 * Updates the available wells based on the selected sheet
 */
function updateAvailableWells(sheetName) {
    console.log(`🏗️ [ScatterPlot] Updating available wells for sheet: "${sheetName}"`);
    
    const wellSelector = document.getElementById('scatter-well-selector');
    
    // Start with empty selector
    wellSelector.innerHTML = '';
    
    // Create "All Wells" as the first option with special styling to make it stand out
    const allWellsOption = document.createElement('option');
    allWellsOption.value = 'all';
    allWellsOption.textContent = '🌐 ALL WELLS';
    allWellsOption.style.fontWeight = 'bold';
    allWellsOption.style.backgroundColor = '#dbeafe';
    allWellsOption.style.color = '#1e40af';
    allWellsOption.setAttribute('data-priority', '0'); // Highest priority
    wellSelector.appendChild(allWellsOption);
    
    // Add a clear visual separator
    const separatorOption = document.createElement('option');
    separatorOption.value = '';
    separatorOption.textContent = '━━━━━━━━━━━━━━━━━━━━━━━━━━━';
    separatorOption.disabled = true;
    separatorOption.style.color = '#6b7280';
    separatorOption.style.fontSize = '0.7em';
    separatorOption.style.textAlign = 'center';
    separatorOption.setAttribute('data-priority', '1');
    wellSelector.appendChild(separatorOption);
    
    if (!sheetName || !obsData[sheetName]) {
        console.log('⚠️ [ScatterPlot] No sheet name provided or sheet data not found');
        // Even without data, keep All Wells at top
        wellSelector.value = 'all';
        scatterState.selectedWell = 'all';
        return;
    }
    
    // Get wells that have data in this sheet and sort them
    const wells = Object.keys(obsData[sheetName]).sort();
    console.log(`🏗️ [ScatterPlot] Found ${wells.length} wells in sheet "${sheetName}": [${wells.join(', ')}]`);
    
    // Add individual well options after separator
    wells.forEach((well, index) => {
        const option = document.createElement('option');
        option.value = well;
        option.textContent = well;
        option.setAttribute('data-priority', String(2 + index)); // Lower priority than All Wells
        wellSelector.appendChild(option);
    });

    // ALWAYS select "All Wells" by default to ensure it stays at the top
    wellSelector.value = 'all';
    scatterState.selectedWell = 'all';
    
    // Force scroll to top to ensure All Wells is visible
    wellSelector.scrollTop = 0;
    
    console.log('🎯 [ScatterPlot] "All Wells" set as default and positioned at top');
    
    // Update map filter to show only wells with data in this sheet
    updateMapFilterForSheet(sheetName);
    
    console.log('✅ [ScatterPlot] Well selector updated successfully with ALL WELLS fixed at top');
}

/**
 * Updates the map filter to show only wells with data in the selected sheet
 */
function updateMapFilterForSheet(sheetName) {
    console.log(`🗺️ [ScatterPlot] Updating map filter for sheet: "${sheetName}"`);
    
    // Find the sheet filter dropdown on the map
    const sheetFilterDropdown = document.getElementById('sheet-filter');
    if (sheetFilterDropdown) {
        console.log(`🔄 [ScatterPlot] Setting sheet filter to: "${sheetName}"`);
        // Set the value to match the selected sheet in scatter plot
        sheetFilterDropdown.value = sheetName;
        
        // Manually trigger the change event to update the map
        const changeEvent = new Event('change');
        sheetFilterDropdown.dispatchEvent(changeEvent);
        
        console.log('✅ [ScatterPlot] Map filter updated successfully');
    } else {
        console.warn('⚠️ [ScatterPlot] Sheet filter dropdown not found on map');
    }
}

/**
 * Updates the scatter plot based on current selections
 */
function updateScatterPlot() {
    const sheetName = scatterState.selectedSheet;
    const wellName = scatterState.selectedWell;
    const modelVersion = scatterState.modelVersion;
    
    console.log(`📈 [ScatterPlot] Updating scatter plot with: Sheet="${sheetName}", Well="${wellName}", Model="${modelVersion}"`);
    
    const chartContainer = document.getElementById('scatter-chart-container');
    
    // Check if we have all required selections
    if (!sheetName || !wellName || !modelVersion) {
        const missing = [];
        if (!sheetName) missing.push('Sheet');
        if (!wellName) missing.push('Well');
        if (!modelVersion) missing.push('Model Version');
        
        console.log(`⚠️ [ScatterPlot] Missing required selections: [${missing.join(', ')}]`);
        chartContainer.innerHTML = '<div class="text-center p-4 text-gray-500">Selecciona una hoja, pozo y simulacion para desplegar gráfica</div>';
        
        // Clear RMSE display when missing selections
        const summaryDiv = document.getElementById('rmse-summary');
        if (summaryDiv) {
            summaryDiv.innerHTML = '';
        }
        
        return;
    }
    
    // Clear any previous error messages
    console.log('🔄 [ScatterPlot] Clearing previous content and showing loading message');
    chartContainer.innerHTML = '<div class="text-center p-4 text-gray-500">Loading data...</div>';
    
    // Check if we have observed data
    if (!obsData[sheetName]) {
        console.log(`❌ [ScatterPlot] No observed data found for sheet: "${sheetName}"`);
        chartContainer.innerHTML = '<div class="text-center p-4 text-gray-500">No se encuentran datos observados para este pozo en esta hoja</div>';
        return;
    }

    // Check if we have simulated data
    if (!simData[sheetName]) {
        console.log(`❌ [ScatterPlot] No simulated data found for sheet: "${sheetName}"`);
        chartContainer.innerHTML = '<div class="text-center p-4 text-gray-500">No hay datos simulados para esta hoja</div>';
        return;
    }

    try {
        // Get the data points
        console.log(`📊 [ScatterPlot] Retrieving data points for analysis`);
        const { obsValues, simValues, wellLabels, dates, grupos, pesos } = getDataPoints(wellName, sheetName, modelVersion);
        
        // Check if we have enough data points
        if (obsValues.length === 0 || simValues.length === 0) {
            console.log(`❌ [ScatterPlot] No matching data points found - Observed: ${obsValues.length}, Simulated: ${simValues.length}`);
            chartContainer.innerHTML = '<div class="text-center p-4 text-gray-500">No se encontraron puntos de datos coincidentes entre valores observados y simulados</div>';
            return;
        }
        
        console.log(`✅ [ScatterPlot] Successfully retrieved ${obsValues.length} data points for analysis`);
        
        // Calculate statistics using weights
        console.log('📊 [ScatterPlot] Calculating weighted R² and RMSE statistics');
        const stats = calculateStatistics(obsValues, simValues, pesos);
        
        // Calculate group statistics if grupos are available
        const groupStats = calculateGroupStatistics(obsValues, simValues, pesos, grupos);
        
        // Validate stats before logging
        if (typeof stats.nrmse === 'number' && typeof stats.rmse === 'number' && !isNaN(stats.nrmse) && !isNaN(stats.rmse)) {
            console.log(`📊 [ScatterPlot] Weighted statistics calculated - nRMSE: ${stats.nrmse.toFixed(3)}, RMSE: ${stats.rmse.toFixed(3)}, Effective points: ${stats.n}`);
            if (groupStats) {
                console.log(`📊 [ScatterPlot] Group statistics calculated for ${Object.keys(groupStats).length} groups`);
            }
        } else {
            console.log(`📊 [ScatterPlot] Statistics calculated but contains invalid values`);
        }
        
        displayStatistics(stats, groupStats);
        
        // Create scatter plot
        console.log('🎨 [ScatterPlot] Creating scatter plot visualization');
        createScatterPlot(chartContainer, obsValues, simValues, wellName, sheetName, stats, dates, wellLabels, grupos);
        
        // For any scenario, always calculate RMSE for all wells to ensure map has complete data
        // This ensures that the map always shows RMSE values for the current sheet and model version
        console.log('🗺️ [ScatterPlot] Calculating RMSE values for all wells to update map');
        calculateRMSEPerWell(sheetName, modelVersion);
        
        console.log('✅ [ScatterPlot] Scatter plot update completed successfully');
        
    } catch (error) {
        console.error('❌ [ScatterPlot] Error creating scatter plot:', error);
        chartContainer.innerHTML = `<div class="text-center p-4 text-red-500">Error creating scatter plot: ${error.message}</div>`;
    }
}

/**
 * Gets data points for observed and simulated data
 */
function getDataPoints(wellName, sheetName, modelVersion) {
    const validObsValues = [];
    const validSimValues = [];
    const wellLabels = [];
    const dates = [];
    const grupos = []; // Add grupos array to store grupo information
    const pesos = []; // Add pesos array to store peso/weight information

    console.log(`📊 [ScatterPlot] Starting data retrieval for: Sheet="${sheetName}", Well="${wellName}", Model="${modelVersion}"`);
    
    // Check if we have the sheet in scatterData
    if (!scatterData[sheetName]) {
        console.error(`❌ [ScatterPlot] Sheet "${sheetName}" not found in scatter data`);
        return { obsValues: [], simValues: [], wellLabels: [], dates: [], grupos: [], pesos: [] };
    }

    // Get sheet metadata to check if grupo and peso data exists
    const sheetMetadata = scatterData[sheetName]['_metadata'] || {};
    const hasGrupoData = sheetMetadata.has_grupo_data || false;
    const hasPesoData = sheetMetadata.has_peso_data || false;
    
    console.log(`📋 [ScatterPlot] Sheet metadata - Has grupo data: ${hasGrupoData}, Has peso data: ${hasPesoData}`);
    
    if (hasGrupoData) {
        if (sheetMetadata.grupos && sheetMetadata.grupos.length > 0) {
            console.log(`🏷️ [ScatterPlot] Available grupos in sheet: [${sheetMetadata.grupos.join(', ')}]`);
        }
    }

    // Function to process a single well
    function processWell(well) {
        console.log(`🏗️ [ScatterPlot] Processing well: "${well}"`);
        
        const wellData = scatterData[sheetName][well];
        if (!wellData) {
            console.log(`⚠️ [ScatterPlot] No scatter data found for well "${well}" in sheet "${sheetName}"`);
            return;
        }

        // Get simulated data for the selected model version
        const simValues = wellData.simulated[modelVersion];
        if (!simValues || simValues.length === 0) {
            console.log(`⚠️ [ScatterPlot] No simulation data for model "${modelVersion}" in well "${well}"`);
            return;
        }

        // Check if this well has grupo and peso data
        const wellHasGrupoData = wellData.grupos && wellData.grupos.length > 0;
        const wellHasPesoData = wellData.pesos && wellData.pesos.length > 0;
        
        // Check for well-specific metadata
        const wellMetadata = wellData.metadata || {};
        
        console.log(`📊 [ScatterPlot] Well "${well}" has ${wellData.dates.length} total data points, Grupo data: ${wellHasGrupoData}, Peso data: ${wellHasPesoData}`);

        let validPointsCount = 0;
        let zeroWeightPointsCount = 0;
        
        // Add valid data points
        for (let i = 0; i < wellData.dates.length; i++) {
            const simValue = simValues[i];
            const obsValue = wellData.observed[i];
            
            if (simValue !== null && obsValue !== null && 
                !isNaN(simValue) && !isNaN(obsValue)) {
                
                validObsValues.push(obsValue);
                validSimValues.push(simValue);
                wellLabels.push(well);
                dates.push(wellData.dates[i]);
                
                // Add grupo information if available
                if (wellHasGrupoData) {
                    grupos.push(wellData.grupos[i]);
                } else {
                    grupos.push(null); // Use null if no grupo info
                }
                
                // Add peso information if available, otherwise default to weight 1
                if (wellHasPesoData) {
                    const peso = wellData.pesos[i];
                    pesos.push(peso);
                    if (peso === 0) {
                        zeroWeightPointsCount++;
                    }
                } else {
                    pesos.push(1); // Default weight of 1 if no peso data
                }
                
                validPointsCount++;
            }
        }
        
        console.log(`✅ [ScatterPlot] Well "${well}" contributed ${validPointsCount} valid data points${zeroWeightPointsCount > 0 ? ` (including ${zeroWeightPointsCount} with zero weight)` : ''}`);
    }

    if (wellName === 'all') {
        // Process all wells that have data
        const availableWells = Object.keys(scatterData[sheetName])
            .filter(key => key !== '_metadata'); // Exclude metadata object
        
        console.log(`🔄 [ScatterPlot] Processing ALL wells - Found ${availableWells.length} wells: [${availableWells.join(', ')}]`);
        availableWells.forEach(processWell);
    } else {
        console.log(`🎯 [ScatterPlot] Processing SINGLE well: "${wellName}"`);
        processWell(wellName);
    }

    const totalPoints = validObsValues.length;
    const totalZeroWeightPoints = pesos.filter(p => p === 0).length;
    console.log(`📊 [ScatterPlot] Data retrieval complete - Total valid points: ${totalPoints}${totalZeroWeightPoints > 0 ? ` (including ${totalZeroWeightPoints} with zero weight)` : ''}`);
    
    if (totalPoints > 0) {
        const obsRange = [Math.min(...validObsValues), Math.max(...validObsValues)];
        const simRange = [Math.min(...validSimValues), Math.max(...validSimValues)];
        console.log(`📊 [ScatterPlot] Data ranges - Observed: [${obsRange[0].toFixed(2)}, ${obsRange[1].toFixed(2)}], Simulated: [${simRange[0].toFixed(2)}, ${simRange[1].toFixed(2)}]`);
        
        if (hasPesoData) {
            const pesoRange = [Math.min(...pesos), Math.max(...pesos)];
            console.log(`⚖️ [ScatterPlot] Weight ranges - Peso: [${pesoRange[0].toFixed(2)}, ${pesoRange[1].toFixed(2)}]`);
        }
    }
    
    return {
        obsValues: validObsValues,
        simValues: validSimValues,
        wellLabels,
        dates,
        grupos,
        pesos
    };
}

/**
 * Calculates statistics (R² and RMSE) between observed and simulated values
 */
function calculateStatistics(obsValues, simValues, weights = null) {
    const n = obsValues.length;
    
    // Handle edge case for single point
    if (n === 1) {
        const obs = obsValues[0];
        const sim = simValues[0];
        const diff = Math.abs(obs - sim);
        
        // Calculate normalized metrics (handle division by zero)
        const nrmse = obs !== 0 ? diff / Math.abs(obs) : 0;
        const nmae = obs !== 0 ? diff / Math.abs(obs) : 0;
        
        return {
            nrmse: nrmse,
            rmse: diff,
            nmae: nmae,
            mae: diff,
            bias: sim - obs,
            nse: 0, // NSE is undefined for single point, display as 0
            mape: obs !== 0 ? (diff / Math.abs(obs)) * 100 : 0,
            n: 1,
            obsMean: obs,
            simMean: sim
        };
    }
    
    // If no weights provided, use equal weights
    if (!weights) {
        weights = new Array(n).fill(1);
    }
    
    // Calculate weighted means
    const totalWeight = weights.reduce((sum, w) => sum + w, 0);
    if (totalWeight === 0) {
        // All weights are zero, return invalid stats
        return {
            nrmse: NaN,
            rmse: NaN,
            nmae: NaN,
            mae: NaN,
            bias: NaN,
            nse: NaN,
            mape: NaN,
            pbias: NaN,
            n: 0,
            obsMean: NaN,
            simMean: NaN
        };
    }
    
    const obsMean = obsValues.reduce((sum, val, i) => sum + val * weights[i], 0) / totalWeight;
    const simMean = simValues.reduce((sum, val, i) => sum + val * weights[i], 0) / totalWeight;
    
    // Calculate weighted total sum of squares
    const totalSumOfSquares = obsValues.reduce((sum, val, i) => sum + weights[i] * Math.pow(val - obsMean, 2), 0);
    
    // Calculate weighted sum of squared residuals and other metrics
    let sumOfSquaredResiduals = 0;
    let sumOfSquaredErrors = 0;
    let sumObsSim = 0;
    let sumObsSquared = 0;
    let sumSimSquared = 0;
    let weightedAbsoluteErrors = 0;
    let effectiveN = 0; // Count of non-zero weight observations
    
    for (let i = 0; i < n; i++) {
        if (weights[i] > 0) { // Only include observations with positive weights
            const diff = obsValues[i] - simValues[i];
            const weight = weights[i];
            
            sumOfSquaredResiduals += weight * Math.pow(diff, 2);
            sumOfSquaredErrors += weight * Math.pow(diff, 2);
            sumObsSim += weight * obsValues[i] * simValues[i];
            sumObsSquared += weight * Math.pow(obsValues[i], 2);
            sumSimSquared += weight * Math.pow(simValues[i], 2);
            weightedAbsoluteErrors += weight * Math.abs(diff);
            effectiveN++;
        }
    }
    
    // Calculate weighted RMSE (root mean square error) using utility function
    const rmse = UtilityFunctions.Statistics.calculateWeightedRMSE(obsValues, simValues, weights);
    
    // Calculate weighted Mean Absolute Error (MAE)
    const mae = weightedAbsoluteErrors / totalWeight;
    
    // Calculate normalized RMSE (nRMSE) - handle division by zero
    const nrmse = obsMean !== 0 ? rmse / Math.abs(obsMean) : 0;
    
    // Calculate normalized MAE (nMAE) - handle division by zero
    const nmae = obsMean !== 0 ? mae / Math.abs(obsMean) : 0;
    
    // Calculate bias (mean error)
    const bias = (simMean - obsMean);
    
    // Calculate Nash-Sutcliffe Efficiency (NSE) - handle edge case
    const nse = totalSumOfSquares > 0 ? 1 - (sumOfSquaredResiduals / totalSumOfSquares) : 0;
    
    // Calculate weighted Mean Absolute Percentage Error (MAPE)
    let mape = 0;
    let mapeSum = 0;
    let mapeWeightSum = 0;
    
    for (let i = 0; i < n; i++) {
        if (weights[i] > 0 && obsValues[i] !== 0) {
            const ape = Math.abs(obsValues[i] - simValues[i]) / Math.abs(obsValues[i]);
            mapeSum += weights[i] * ape;
            mapeWeightSum += weights[i];
        }
    }
    
    mape = mapeWeightSum > 0 ? (mapeSum / mapeWeightSum) * 100 : 0;
    
    // Calculate Percent Bias (PBIAS)
    const pbias = obsMean !== 0 ? ((simMean - obsMean) / obsMean) * 100 : 0;
    
    return { 
        nrmse, 
        rmse, 
        nmae, 
        mae, 
        bias, 
        nse, 
        mape,
        pbias,
        n: effectiveN, // Return the effective number of observations (with positive weights)
        obsMean,
        simMean
    };
}

/**
 * Calculates RMSE statistics by groups
 */
function calculateGroupStatistics(obsValues, simValues, weights = null, grupos = []) {
    if (!grupos || grupos.length === 0 || grupos.every(g => g === null || g === undefined)) {
        return null; // No group data available
    }
    
    // Group data by grupos
    const groupedData = {};
    for (let i = 0; i < obsValues.length; i++) {
        const grupo = grupos[i] || 'Sin Grupo';
        if (!groupedData[grupo]) {
            groupedData[grupo] = {
                obsValues: [],
                simValues: [],
                weights: []
            };
        }
        groupedData[grupo].obsValues.push(obsValues[i]);
        groupedData[grupo].simValues.push(simValues[i]);
        groupedData[grupo].weights.push(weights ? weights[i] : 1);
    }
    
    // Calculate full statistics for each group
    const groupStats = {};
    Object.entries(groupedData).forEach(([grupo, data]) => {
        const stats = calculateStatistics(data.obsValues, data.simValues, data.weights);
        groupStats[grupo] = {
            rmse: stats.rmse,
            nrmse: stats.nrmse,
            mae: stats.mae,
            nmae: stats.nmae,
            bias: stats.bias,
            nse: stats.nse,
            pbias: stats.pbias,
            n: stats.n,
            effectivePoints: data.weights.filter(w => w > 0).length
        };
    });
    
    return groupStats;
}

/**
 * Displays the calculated statistics in a compact and modern format
 */
function displayStatistics(stats, groupStats = null) {
    const statsBox = document.getElementById('statistics-box');
    if (!statsBox) return;
    
    // Validate stats object and provide safe defaults
    if (!stats || typeof stats !== 'object') {
        console.error('Invalid stats object provided to displayStatistics');
        return;
    }
    
    // Create safe stats with default values for undefined properties
    const safeStats = {
        nrmse: (typeof stats.nrmse === 'number' && !isNaN(stats.nrmse)) ? stats.nrmse : 0,
        rmse: (typeof stats.rmse === 'number' && !isNaN(stats.rmse)) ? stats.rmse : 0,
        mae: (typeof stats.mae === 'number' && !isNaN(stats.mae)) ? stats.mae : 0,
        nmae: (typeof stats.nmae === 'number' && !isNaN(stats.nmae)) ? stats.nmae : 0,
        bias: (typeof stats.bias === 'number' && !isNaN(stats.bias)) ? stats.bias : 0,
        nse: (typeof stats.nse === 'number' && !isNaN(stats.nse)) ? stats.nse : 0,
        pbias: (typeof stats.pbias === 'number' && !isNaN(stats.pbias)) ? stats.pbias : 0,
        n: (typeof stats.n === 'number' && !isNaN(stats.n)) ? stats.n : 0
    };

    // Find the existing flex container and statistics section
    const flexContainer = statsBox.querySelector('.flex.items-start.space-x-4');
    const statisticsSection = flexContainer?.querySelector('.flex-1');
    const rmseSection = flexContainer?.querySelector('.w-20.flex-shrink-0');
    
    if (!flexContainer || !statisticsSection || !rmseSection) {
        console.error('Statistics layout structure not found');
        return;
    }
    
    // Store group RMSE values in state for use in chart legend
    if (groupStats && Object.keys(groupStats).length > 1) {
        scatterState.groupRMSEValues = groupStats;
    } else {
        scatterState.groupRMSEValues = {};
    }
    
    // Update only the statistics section content, preserve RMSE section - MUCH MORE COMPACT
    statisticsSection.innerHTML = `
        <div class="bg-gradient-to-r from-gray-50 to-blue-50 p-2 rounded border border-gray-200">
            <h3 class="text-xs font-semibold text-gray-800 mb-2 flex items-center">
                <svg class="w-3 h-3 mr-1 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 00-2-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v4"></path>
                </svg>
                Estadísticas
                <button id="stats-info-btn" class="ml-2 text-blue-500 hover:text-blue-700 transition-colors duration-200" title="Información sobre las estadísticas">
                    <svg class="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"></path>
                    </svg>
                </button>
            </h3>
            
            <!-- Primary Statistics Grid - Very Compact -->
            <div class="grid grid-cols-4 gap-1 mb-2">
                <div class="bg-white p-1 rounded border border-blue-200 text-center">
                    <div class="text-sm font-bold text-blue-600">${(safeStats.nrmse * 100).toFixed(1)}%</div>
                    <div class="text-xs text-gray-600" style="font-size: 10px;">nRMSE</div>
                </div>
                <div class="bg-white p-1 rounded border border-red-200 text-center">
                    <div class="text-sm font-bold text-red-600">${safeStats.rmse.toFixed(3)}</div>
                    <div class="text-xs text-gray-600" style="font-size: 10px;">RMSE</div>
                </div>
                <div class="bg-white p-1 rounded border border-orange-200 text-center">
                    <div class="text-sm font-bold text-orange-600">${(safeStats.nmae * 100).toFixed(1)}%</div>
                    <div class="text-xs text-gray-600" style="font-size: 10px;">nMAE</div>
                </div>
                <div class="bg-white p-1 rounded border border-purple-200 text-center">
                    <div class="text-sm font-bold text-purple-600">${safeStats.mae.toFixed(3)}</div>
                    <div class="text-xs text-gray-600" style="font-size: 10px;">MAE</div>
                </div>
            </div>
            
            <!-- Secondary Statistics - Super Compact Grid -->
            <div class="grid grid-cols-4 gap-1 text-xs">
                <div class="bg-gray-50 px-1 py-0.5 rounded text-center">
                    <div class="font-semibold text-gray-700" style="font-size: 11px;">${safeStats.bias.toFixed(3)}</div>
                    <div class="text-gray-500" style="font-size: 9px;">Bias</div>
                </div>
                <div class="bg-gray-50 px-1 py-0.5 rounded text-center">
                    <div class="font-semibold text-gray-700" style="font-size: 11px;">${safeStats.nse.toFixed(3)}</div>
                    <div class="text-gray-500" style="font-size: 9px;">NSE</div>
                </div>
                <div class="bg-gray-50 px-1 py-0.5 rounded text-center">
                    <div class="font-semibold text-gray-700" style="font-size: 11px;">${safeStats.pbias.toFixed(1)}%</div>
                    <div class="text-gray-500" style="font-size: 9px;">PBIAS</div>
                </div>
                <div class="bg-gray-50 px-1 py-0.5 rounded text-center">
                    <div class="font-semibold text-gray-700" style="font-size: 11px;">${safeStats.n}</div>
                    <div class="text-gray-500" style="font-size: 9px;">Puntos</div>
                </div>
            </div>
        </div>
    `;
    
    console.log('Statistics updated with compact layout while preserving RMSE toggle');
}

/**
 * Creates a scatter plot comparing observed vs simulated values
 */
function createScatterPlot(container, obsValues, simValues, wellName, sheetName, stats, dates = [], wellLabels = [], grupos = []) {
    console.log(`🎨 [ScatterPlot] Creating scatter plot - Well: "${wellName}", Sheet: "${sheetName}", Points: ${obsValues.length}`);
    console.log(`📊 [ScatterPlot] Raw input data - Obs: [${obsValues.slice(0, 3).join(', ')}${obsValues.length > 3 ? '...' : ''}], Sim: [${simValues.slice(0, 3).join(', ')}${simValues.length > 3 ? '...' : ''}]`);
    
    // Clear container
    container.innerHTML = '';
    
    // Center container div
    const centerDiv = document.createElement('div');
    centerDiv.className = 'flex justify-center items-center w-full h-full';
    container.appendChild(centerDiv);
    
    // Create chart div with full width
    const chartDiv = document.createElement('div');
    chartDiv.style.width = '100%';
    chartDiv.style.height = '100%';
    centerDiv.appendChild(chartDiv);
    
    // Filter out NaN values for both arrays
    const validData = obsValues.map((obs, i) => ({
        obs: obs,
        sim: simValues[i],
        date: dates[i] || '',
        label: wellLabels[i] || '',
        grupo: grupos[i] || null
    })).filter(point => {
        const isValid = !isNaN(point.obs) && !isNaN(point.sim) && 
                        point.obs !== null && point.sim !== null &&
                        point.obs !== undefined && point.sim !== undefined;
        if (!isValid) {
            console.log(`🚫 [ScatterPlot] Filtering out invalid point: obs=${point.obs}, sim=${point.sim}`);
        }
        return isValid;
    });
    
    console.log(`📊 [ScatterPlot] After filtering: ${validData.length} valid data points from ${obsValues.length} original points`);
    
    if (validData.length === 0) {
        console.error('❌ [ScatterPlot] No valid data points found after filtering');
        container.innerHTML = '<div class="text-center p-4 text-red-500">No valid data points for plotting</div>';
        return;
    }
    
    console.log(`📊 [ScatterPlot] Using ${validData.length} valid data points`);
    if (validData.length === 1) {
        console.log(`🎯 [ScatterPlot] SINGLE POINT DETECTED: obs=${validData[0].obs}, sim=${validData[0].sim}, date=${validData[0].date}, label=${validData[0].label}`);
    }
    
    // Extract valid values for plotting
    const validObsValues = validData.map(d => d.obs);
    const validSimValues = validData.map(d => d.sim);
    
    // Let Plotly handle the axis ranges automatically - no manual calculation
    const data = [];
    let traceCount = 0;
    
    // Check if we're in multi-well mode based on wellLabels
    const isMultiWell = wellLabels && wellLabels.length > 0 && wellLabels.some(label => label && label.trim() !== '');
    
    if (isMultiWell) {
        console.log('📊 [ScatterPlot] Multi-well mode detected');
        
        // Group data by grupos first, then by well labels if no grupos
        const shouldGroupByGrupo = validData.some(point => point.grupo && point.grupo.trim() !== '');
        
        if (shouldGroupByGrupo) {
            console.log('📊 [ScatterPlot] Grouping by GRUPO for coloring');
            
            // Group data by grupos
            const groupedData = {};
            validData.forEach(point => {
                const grupo = point.grupo || 'Sin Grupo';
                if (!groupedData[grupo]) {
                    groupedData[grupo] = [];
                }
                groupedData[grupo].push(point);
            });
            
            // Create traces for each grupo with different colors
            const colors = ['#3498db', '#e74c3c', '#2ecc71', '#f39c12', '#9b59b6', '#1abc9c', '#e67e22', '#34495e', '#95a5a6', '#d35400'];
            let colorIndex = 0;
            
            Object.entries(groupedData).forEach(([grupo, points]) => {
                const color = colors[colorIndex % colors.length];
                console.log(`🎨 [ScatterPlot] Creating trace for grupo "${grupo}" with ${points.length} points, color: ${color}`);
                
                // Get RMSE value for this group if available
                const groupRMSE = scatterState.groupRMSEValues[grupo];
                const rmseText = groupRMSE ? ` | RMSE: ${groupRMSE.rmse.toFixed(3)}` : '';
                
                // Determine mode based on number of points
                let plotMode = 'markers';
                if (points.length === 1) {
                    plotMode = 'markers'; // Show markers for single points
                    console.log(`🎯 [ScatterPlot] Single point in grupo "${grupo}" - using enhanced marker`);
                } else if (points.length > 1) {
                    plotMode = 'markers'; // Keep as markers for multiple points too
                }
                
                data.push({
                    x: points.map(p => p.obs),
                    y: points.map(p => p.sim),
                    type: 'scatter',
                    mode: plotMode,
                    marker: {
                        color: color,
                        size: points.length === 1 ? 12 : 8, // Larger marker for single points
                        opacity: 0.8,
                        line: {
                            color: '#34495e',
                            width: points.length === 1 ? 2 : 1 // Thicker border for single points
                        },
                        symbol: points.length === 1 ? 'diamond' : 'circle' // Different symbol for single points
                    },
                    name: `${grupo}<br>${points.length} puntos${rmseText}`,
                    hovertemplate: 'Well: %{customdata.label}<br>Date: %{customdata.date}<br>Observed: %{x:.2f}<br>Simulated: %{y:.2f}<br>Grupo: %{customdata.grupo}<extra></extra>',
                    customdata: points.map(p => ({
                        label: p.label,
                        date: p.date,
                        grupo: p.grupo
                    }))
                });
                
                traceCount++;
                colorIndex++;
            });
        } else {
            console.log('📊 [ScatterPlot] No grupos found, grouping by WELL for coloring');
            
            // Group data by well labels (fallback to original behavior)
            const groupedData = {};
            validData.forEach(point => {
                const label = point.label || 'Unknown';
                if (!groupedData[label]) {
                    groupedData[label] = [];
                }
                groupedData[label].push(point);
            });
            
            // Create traces for each well with different colors
            const colors = ['#3498db', '#e74c3c', '#2ecc71', '#f39c12', '#9b59b6', '#1abc9c', '#e67e22', '#34495e'];
            let colorIndex = 0;
            
            Object.entries(groupedData).forEach(([wellLabel, points]) => {
                const color = colors[colorIndex % colors.length];
                console.log(`🎨 [ScatterPlot] Creating trace for well "${wellLabel}" with ${points.length} points, color: ${color}`);
                
                // Determine mode based on number of points
                let plotMode = 'markers';
                if (points.length === 1) {
                    plotMode = 'markers'; // Show markers for single points
                    console.log(`🎯 [ScatterPlot] Single point in well "${wellLabel}" - using enhanced marker`);
                }
                
                data.push({
                    x: points.map(p => p.obs),
                    y: points.map(p => p.sim),
                    type: 'scatter',
                    mode: plotMode,
                    marker: {
                        color: color,
                        size: points.length === 1 ? 12 : 8, // Larger marker for single points
                        opacity: 0.8,
                        line: {
                            color: '#34495e',
                            width: points.length === 1 ? 2 : 1 // Thicker border for single points
                        },
                        symbol: points.length === 1 ? 'diamond' : 'circle' // Different symbol for single points
                    },
                    name: `${wellLabel} (${points.length} puntos)`,
                    hovertemplate: 'Well: %{customdata.label}<br>Date: %{customdata.date}<br>Observed: %{x:.2f}<br>Simulated: %{y:.2f}' + 
                                   (points[0].grupo ? '<br>Grupo: %{customdata.grupo}' : '') + 
                                   '<extra></extra>',
                    customdata: points.map(p => ({
                        label: p.label,
                        date: p.date,
                        grupo: p.grupo
                    }))
                });
                
                traceCount++;
                colorIndex++;
            });
        }
    } else {
        console.log('📊 [ScatterPlot] Single well mode detected');
        
        // Determine mode based on number of points
        let plotMode = 'markers';
        if (validData.length === 1) {
            plotMode = 'markers'; // Show markers for single points
            console.log('🎯 [ScatterPlot] Single data point detected - using enhanced marker visibility');
        }
        
        data.push({
            x: validObsValues,
            y: validSimValues,
            type: 'scatter',
            mode: plotMode,
            marker: {
                color: '#3498db',
                size: validData.length === 1 ? 15 : 10, // Much larger marker for single points
                opacity: 0.8,
                line: {
                    color: '#34495e',
                    width: validData.length === 1 ? 3 : 1 // Thicker border for single points
                },
                symbol: validData.length === 1 ? 'diamond' : 'circle' // Different symbol for single points
            },
            name: validData.length === 1 ? 'Dato Único' : 'Datos',
            hovertemplate: 'Well: %{customdata.label}<br>Date: %{customdata.date}<br>Observed: %{x:.2f}<br>Simulated: %{y:.2f}' + 
                           (validData[0].grupo ? '<br>Grupo: %{customdata.grupo}' : '') + 
                           '<extra></extra>',
            customdata: validData.map(p => ({
                label: p.label || wellName, // Include label for map zoom functionality
                date: p.date,
                grupo: p.grupo
            }))
        });
        traceCount++;
    }
    
    // Add 45-degree line - improved handling for single points
    console.log('📏 [ScatterPlot] Adding 45° reference line');
    
    if (validData.length === 1) {
        // For single points, create a proper line that extends beyond the point
        const singleObs = validObsValues[0];
        const singleSim = validSimValues[0];
        const range = Math.max(Math.abs(singleObs), Math.abs(singleSim));
        const margin = range * 0.2; // 20% margin
        const lineMin = Math.min(singleObs, singleSim) - margin;
        const lineMax = Math.max(singleObs, singleSim) + margin;
        
        console.log(`📏 [ScatterPlot] Single point line: range=${range}, margin=${margin}, line=[${lineMin}, ${lineMax}]`);
        
        data.push({
            x: [lineMin, lineMax],
            y: [lineMin, lineMax],
            type: 'scatter',
            mode: 'lines',
            line: {
                color: '#2c3e50',
                width: 2,
                dash: 'dash'
            },
            name: 'Línea 1:1',
            hoverinfo: 'skip',
            showlegend: true
        });
    } else {
        // For multiple points, create a proper 1:1 line across the data range
        const allValues = [...validObsValues, ...validSimValues];
        const minValue = Math.min(...allValues);
        const maxValue = Math.max(...allValues);
        
        console.log(`📏 [ScatterPlot] Multiple points line: range=[${minValue.toFixed(2)}, ${maxValue.toFixed(2)}]`);
        
        data.push({
            x: [minValue, maxValue],
            y: [minValue, maxValue], // This creates the true 45° line (1:1)
            type: 'scatter',
            mode: 'lines',
            line: {
                color: '#2c3e50',
                width: 2,
                dash: 'dash'
            },
            name: 'Línea 1:1',
            hoverinfo: 'skip',
            showlegend: true
        });
    }
    traceCount++;
    
    console.log(`📊 [ScatterPlot] Created ${traceCount} traces total (including reference line)`);
    console.log(`📊 [ScatterPlot] Data traces summary: ${data.map((trace, i) => `Trace ${i}: ${trace.name} (${trace.x?.length || 0} points)`).join(', ')}`);
    
    // Create the professional layout - let Plotly auto-determine ranges
    const layout = {
        width: null,
        height: null,
        autosize: true,
        margin: { t: 10, r: 10, l: 50, b: 45 },
        
        xaxis: {
            title: {
                text: 'Observado',
                font: { size: 14, color: '#2c3e50', family: 'Segoe UI' },
                standoff: 15
            },
            showgrid: true,
            gridcolor: '#ecf0f1',
            gridwidth: 1,
            showline: true,
            linecolor: '#34495e',
            linewidth: 1.5,
            mirror: true,
            ticks: 'outside',
            ticklen: 5,
            tickwidth: 1,
            tickcolor: '#34495e',
            tickfont: { size: 12, color: '#2c3e50', family: 'Segoe UI' },
            zeroline: false,
            automargin: true
            // No range specified - let Plotly auto-determine
        },
        
        yaxis: {
            title: {
                text: 'Simulado', 
                font: { size: 14, color: '#2c3e50', family: 'Segoe UI' },
                standoff: 15
            },
            showgrid: true,
            gridcolor: '#ecf0f1',
            gridwidth: 1,
            showline: true,
            linecolor: '#34495e',
            linewidth: 1.5,
            mirror: true,
            ticks: 'outside',
            ticklen: 5,
            tickwidth: 1,
            tickcolor: '#34495e',
            tickfont: { size: 12, color: '#2c3e50', family: 'Segoe UI' },
            zeroline: false,
            automargin: true,
            scaleanchor: 'x',  // This ensures 1:1 aspect ratio
            scaleratio: 1      // This ensures 1:1 aspect ratio
            // No range specified - let Plotly auto-determine
        },
        
        legend: {
            orientation: 'v',
            x: 1.02,
            y: 0.5,
            xanchor: 'left',
            yanchor: 'middle',
            font: { size: 11, color: '#2c3e50', family: 'Segoe UI' },
            bgcolor: 'rgba(255,255,255,0.9)',
            bordercolor: '#34495e',
            borderwidth: 1
        },
        
        plot_bgcolor: '#fefefe',
        paper_bgcolor: 'white',
        
        hovermode: 'closest',
        hoverlabel: {
            bgcolor: 'rgba(255,255,255,0.95)',
            bordercolor: '#34495e',
            borderwidth: 1,
            font: { size: 11, color: '#2c3e50', family: 'Segoe UI' }
        }
    };
    
    // Configuration for the plot
    const config = {
        displaylogo: false,
        responsive: true,
        modeBarButtonsToRemove: ['lasso2d', 'select2d', 'toggleSpikelines'],
        displayModeBar: true,
        scrollZoom: true,
        toImageButtonOptions: {
            format: 'png',
            filename: `${wellName}_${sheetName}_scatter`,
            height: 700,
            width: 900,
            scale: 3
        }
    };
    
    // Create the plot
    console.log('🎨 [ScatterPlot] Rendering plot with Plotly');
    console.log(`🎨 [ScatterPlot] Plot data summary: ${data.length} traces with a total of ${data.reduce((sum, trace) => sum + (trace.x?.length || 0), 0)} data points`);
    
    Plotly.newPlot(chartDiv, data, layout, config)
        .then(() => {
            console.log('✅ [ScatterPlot] Plot rendered successfully');
            
            // Add legend click handler FIRST to store visibility state
            chartDiv.on('plotly_legendclick', function(eventData) {
                console.log('📊 [ScatterPlot] Legend clicked for trace:', eventData);
                
                // Store the visibility state after the legend click is processed
                setTimeout(() => {
                    storeGroupVisibilityState(chartDiv);
                }, 100);
                
                // Return true to allow default legend behavior
                return true;
            });
            
            // Add a longer delay before restoring group visibility to ensure the chart is fully rendered
            setTimeout(() => {
                console.log('🔄 [ScatterPlot] Attempting to restore group visibility state...');
                restoreGroupVisibilityState(chartDiv);
            }, 200);
            
            // Add click handler for well selection if in multi-well mode
            if (isMultiWell && typeof window.scatterPlotMapController !== 'undefined' && window.scatterPlotMapController.zoomToWell) {
                console.log('📝 [ScatterPlot] Registering click handler - conditions met:', {
                    isMultiWell: isMultiWell,
                    hasMapController: typeof window.scatterPlotMapController !== 'undefined',
                    hasZoomMethod: typeof window.scatterPlotMapController.zoomToWell === 'function'
                });
                
                chartDiv.on('plotly_click', function(eventData) {
                    console.log('🖱️ [ScatterPlot] Plot clicked! Event data:', eventData);
                    
                    if (eventData.points && eventData.points.length > 0) {
                        const clickedPoint = eventData.points[0];
                        console.log('📍 [ScatterPlot] Clicked point details:', {
                            pointIndex: clickedPoint.pointIndex,
                            traceIndex: clickedPoint.traceIndex,
                            hasCustomData: !!clickedPoint.data.customdata,
                            customDataLength: clickedPoint.data.customdata ? clickedPoint.data.customdata.length : 0
                        });
                        
                        if (clickedPoint.data.customdata && clickedPoint.pointIndex < clickedPoint.data.customdata.length) {
                            const customData = clickedPoint.data.customdata[clickedPoint.pointIndex];
                            console.log('🔍 [ScatterPlot] Custom data for clicked point:', customData);
                            
                            if (customData && customData.label) {
                                console.log(`🗺️ [ScatterPlot] Attempting to zoom to well: "${customData.label}"`);
                                
                                // Verify mapController is still available
                                if (window.scatterPlotMapController && typeof window.scatterPlotMapController.zoomToWell === 'function') {
                                    try {
                                        const result = window.scatterPlotMapController.zoomToWell(customData.label);
                                        console.log(`✅ [ScatterPlot] Zoom operation result:`, result);
                                    } catch (error) {
                                        console.error('❌ [ScatterPlot] Error during zoom operation:', error);
                                    }
                                } else {
                                    console.error('❌ [ScatterPlot] MapController or zoomToWell method not available during click');
                                }
                            } else {
                                console.warn('⚠️ [ScatterPlot] No label found in custom data:', customData);
                            }
                        } else {
                            console.warn('⚠️ [ScatterPlot] No custom data available for clicked point');
                        }
                    } else {
                        console.warn('⚠️ [ScatterPlot] No points data in click event');
                    }
                });
                
                console.log('🔗 [ScatterPlot] Click handler for map zoom registered successfully');
            } else {
                console.warn('⚠️ [ScatterPlot] Click handler not registered - Missing mapController or not in multi-well mode');
                console.log('Debug info:', {
                    isMultiWell,
                    hasMapController: typeof window.scatterPlotMapController !== 'undefined',
                    hasZoomMethod: window.scatterPlotMapController?.zoomToWell !== undefined
                });
            }
        })
        .catch(error => {
            console.error('❌ [ScatterPlot] Error creating plot:', error);
            container.innerHTML = `<div class="text-center p-4 text-red-500">Error creating scatter plot: ${error.message}</div>`;
        });
}

/**
 * Populates the model version selector with options
 */
function populateModelVersionOptions(selector, versions) {
    // Add options in the same order as provided in the source array
    for (let i = 0; i < versions.length; i++) {
        const option = document.createElement('option');
        option.value = versions[i];
        option.textContent = versions[i];
        selector.appendChild(option);
    }
    
    // If there's only one version, select it by default
    if (versions.length === 1) {
        selector.value = versions[0];
        scatterState.modelVersion = versions[0];
    }
}

/**
 * Adjusts the height of the scatter chart container
 */
function adjustChartContainerHeight() {
    const chartContainer = document.getElementById('scatter-chart-container');
    if (!chartContainer) return;
    
    // Calculate available space
    const chartContainerTop = chartContainer.getBoundingClientRect().top;
    
    // Calculate the distance from the top of the charts wrapper to the bottom of the window
    // Leave padding at the bottom (50px)
    const availableHeight = window.innerHeight - chartContainerTop - 50;
    
    // Set a minimum height
    const minHeight = 300;
    
    // Apply the calculated height or the minimum height, whichever is larger
    chartContainer.style.height = `${Math.max(minHeight, availableHeight)}px`;
}

/**
 * Calculates RMSE for each individual well and updates the map
 */
function calculateRMSEPerWell(sheetName, modelVersion) {
    console.log(`📊 [ScatterPlot] Starting weighted RMSE calculation for all wells - Sheet: "${sheetName}", Model: "${modelVersion}"`);
    
    // Get all wells in the sheet
    const wells = Object.keys(scatterData[sheetName])
        .filter(key => key !== '_metadata'); // Exclude metadata object
    
    console.log(`🏗️ [ScatterPlot] Found ${wells.length} wells to process for RMSE calculation`);
    
    // Store RMSE values for each well
    const rmseValues = {};
    let maxRMSE = 0;
    let minRMSE = Infinity;
    let processedWells = 0;
    let skippedWells = 0;
    let wellsWithZeroWeights = 0;
    
    // Get sheet metadata to check if peso data is available
    const sheetMetadata = scatterData[sheetName]['_metadata'] || {};
    const hasPesoData = sheetMetadata.has_peso_data || false;
    
    console.log(`⚖️ [ScatterPlot] Sheet has peso data: ${hasPesoData}`);
    
    // Process each well to calculate RMSE
    wells.forEach(well => {
        const { obsValues, simValues, pesos } = getDataPoints(well, sheetName, modelVersion);
        
        // Skip if not enough data points
        if (obsValues.length === 0 || simValues.length === 0) {
            console.log(`⚠️ [ScatterPlot] Skipping well "${well}" - insufficient data (Obs: ${obsValues.length}, Sim: ${simValues.length})`);
            skippedWells++;
            return;
        }
        
        // Check if all weights are zero (this well should be excluded from map in RMSE mode)
        const hasPositiveWeights = pesos.some(p => p > 0);
        if (hasPesoData && !hasPositiveWeights) {
            console.log(`⚠️ [ScatterPlot] Skipping well "${well}" - all observation weights are zero`);
            wellsWithZeroWeights++;
            skippedWells++;
            return;
        }
        
        // Calculate weighted RMSE for this well
        const stats = calculateStatistics(obsValues, simValues, pesos);
        
        // Validate stats.rmse before using it
        if (typeof stats.rmse !== 'number' || isNaN(stats.rmse)) {
            console.warn(`⚠️ [ScatterPlot] Invalid RMSE for well "${well}" - skipping`);
            skippedWells++;
            return;
        }
        
        rmseValues[well] = stats.rmse;
        processedWells++;
        
        // Track min and max RMSE values
        if (stats.rmse > maxRMSE) maxRMSE = stats.rmse;
        if (stats.rmse < minRMSE) minRMSE = stats.rmse;
        
        const weightInfo = hasPesoData ? `, Effective points: ${stats.n}` : '';
        console.log(`📊 [ScatterPlot] Well "${well}" - Weighted RMSE: ${stats.rmse.toFixed(3)} (${obsValues.length} total points${weightInfo})`);
    });
    
    // Log RMSE range information
    console.log(`📊 [ScatterPlot] Weighted RMSE calculation complete - Processed: ${processedWells} wells, Skipped: ${skippedWells} wells`);
    if (wellsWithZeroWeights > 0) {
        console.log(`⚖️ [ScatterPlot] Wells with all zero weights (excluded): ${wellsWithZeroWeights}`);
    }
    
    if (processedWells > 0 && typeof minRMSE === 'number' && typeof maxRMSE === 'number' && !isNaN(minRMSE) && !isNaN(maxRMSE)) {
        console.log(`📊 [ScatterPlot] RMSE range: ${minRMSE.toFixed(3)} to ${maxRMSE.toFixed(3)}`);
    } else {
        console.log(`📊 [ScatterPlot] No valid RMSE values calculated`);
    }
    
    // Update state
    scatterState.wellRMSEValues = rmseValues;
    
    // Update map with new RMSE values
    if (window.TabManager.getActiveTab() === 'scatter-plot' && 
        typeof window.TabManager.getMapController().setWellRMSEValues === 'function') {
        console.log('🗺️ [ScatterPlot] Updating map with weighted RMSE values');
        
        // Get all wells that are in this sheet to handle visibility correctly
        const wellsInSheet = new Set(wells);
        
        // Create the map update object with ONLY wells that are in this sheet
        const mapController = window.TabManager.getMapController();
        
        // First update RMSE values
        mapController.setWellRMSEValues(rmseValues);
        
        // Then explicitly hide any wells that are not in this sheet when in RMSE mode
        // Also hide wells with zero weights in RMSE mode
        if (scatterState.rmseMode && mapController.wellMarkers) {
            let hiddenWells = 0;
            Object.keys(mapController.wellMarkers).forEach(wellName => {
                const marker = mapController.wellMarkers[wellName];
                if (marker && marker.getElement()) {
                    // If well is not in this sheet, or has zero weights and RMSE mode is active, hide it
                    const shouldHide = !wellsInSheet.has(wellName) || 
                                     (scatterState.rmseMode && !rmseValues.hasOwnProperty(wellName));
                    
                    if (shouldHide) {
                        marker.getElement().style.display = 'none';
                        hiddenWells++;
                    }
                }
            });
            
            if (hiddenWells > 0) {
                console.log(`🗺️ [ScatterPlot] Hidden ${hiddenWells} wells (not in current sheet or zero weights in RMSE mode)`);
            }
        }
        
        console.log('✅ [ScatterPlot] Map RMSE visualization updated successfully');
    }
    
    console.log('✅ [ScatterPlot] Weighted RMSE calculation and map update completed');
}

/**
 * Shows a modal with information about each statistic
 */
function showStatisticsInfoModal() {
    // Remove existing modal if present
    const existingModal = document.getElementById('stats-info-modal');
    if (existingModal) {
        existingModal.remove();
    }
    
    // Create modal HTML
    const modalHTML = `
        <div id="stats-info-modal" class="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50" style="z-index: 9999;">
            <div class="bg-white rounded-lg shadow-xl max-w-7xl w-11/12 max-h-5/6 overflow-y-auto">
                <!-- Modal Header -->
                <div class="bg-gradient-to-r from-blue-600 to-blue-700 text-white p-4 rounded-t-lg">
                    <div class="flex justify-between items-center">
                        <h2 class="text-xl font-bold flex items-center">
                            <svg class="w-6 h-6 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 00-2-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v4"></path>
                            </svg>
                            Información sobre Estadísticas
                        </h2>
                        <button id="close-stats-modal" class="text-white hover:text-gray-200 transition-colors duration-200">
                            <svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"></path>
                            </svg>
                        </button>
                    </div>
                </div>
                
                <!-- Modal Content -->
                <div class="p-6">
                    <p class="text-gray-600 mb-6">A continuación se describe cómo se calcula cada estadística utilizada para evaluar el desempeño del modelo:</p>
                    
                                         <div class="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-4 gap-4">
                        <!-- NRMSE -->
                        <div class="bg-blue-50 border border-blue-200 rounded-lg p-4">
                            <h3 class="font-semibold text-blue-800 mb-2 flex items-center">
                                <div class="w-4 h-4 bg-blue-600 rounded mr-2"></div>
                                nRMSE (%)
                            </h3>
                            <p class="text-sm text-gray-700 mb-2"><strong>Error Cuadrático Medio Normalizado</strong></p>
                            <div class="bg-white p-3 rounded border text-xs font-mono">
                                nRMSE = (RMSE / |mean(observado)|) × 100
                            </div>
                            <p class="text-xs text-gray-600 mt-2">
                                Expresa el RMSE como porcentaje del valor medio observado. Valores menores indican mejor ajuste.
                            </p>
                        </div>

                        <!-- RMSE -->
                        <div class="bg-red-50 border border-red-200 rounded-lg p-4">
                            <h3 class="font-semibold text-red-800 mb-2 flex items-center">
                                <div class="w-4 h-4 bg-red-600 rounded mr-2"></div>
                                RMSE
                            </h3>
                            <p class="text-sm text-gray-700 mb-2"><strong>Error Cuadrático Medio</strong></p>
                            <div class="bg-white p-3 rounded border text-xs font-mono">
                                RMSE = √(Σ(observado - simulado)² / n)
                            </div>
                            <p class="text-xs text-gray-600 mt-2">
                                Mide la diferencia promedio entre valores observados y simulados. Penaliza más los errores grandes.
                            </p>
                        </div>

                        <!-- NMAE -->
                        <div class="bg-orange-50 border border-orange-200 rounded-lg p-4">
                            <h3 class="font-semibold text-orange-800 mb-2 flex items-center">
                                <div class="w-4 h-4 bg-orange-600 rounded mr-2"></div>
                                nMAE (%)
                            </h3>
                            <p class="text-sm text-gray-700 mb-2"><strong>Error Absoluto Medio Normalizado</strong></p>
                            <div class="bg-white p-3 rounded border text-xs font-mono">
                                nMAE = (MAE / |mean(observado)|) × 100
                            </div>
                            <p class="text-xs text-gray-600 mt-2">
                                Expresa el MAE como porcentaje del valor medio observado. Menos sensible a valores atípicos que nRMSE.
                            </p>
                        </div>

                        <!-- MAE -->
                        <div class="bg-purple-50 border border-purple-200 rounded-lg p-4">
                            <h3 class="font-semibold text-purple-800 mb-2 flex items-center">
                                <div class="w-4 h-4 bg-purple-600 rounded mr-2"></div>
                                MAE
                            </h3>
                            <p class="text-sm text-gray-700 mb-2"><strong>Error Absoluto Medio</strong></p>
                            <div class="bg-white p-3 rounded border text-xs font-mono">
                                MAE = Σ|observado - simulado| / n
                            </div>
                            <p class="text-xs text-gray-600 mt-2">
                                Promedio de las diferencias absolutas. Menos sensible a valores atípicos que RMSE.
                            </p>
                        </div>

                        <!-- Bias -->
                        <div class="bg-gray-50 border border-gray-200 rounded-lg p-4">
                            <h3 class="font-semibold text-gray-800 mb-2 flex items-center">
                                <div class="w-4 h-4 bg-gray-600 rounded mr-2"></div>
                                Bias
                            </h3>
                            <p class="text-sm text-gray-700 mb-2"><strong>Sesgo o Error Sistemático</strong></p>
                            <div class="bg-white p-3 rounded border text-xs font-mono">
                                Bias = mean(simulado) - mean(observado)
                            </div>
                            <p class="text-xs text-gray-600 mt-2">
                                Indica si el modelo tiende a sobreestimar (+) o subestimar (-) los valores.
                            </p>
                        </div>

                        <!-- NSE -->
                        <div class="bg-green-50 border border-green-200 rounded-lg p-4">
                            <h3 class="font-semibold text-green-800 mb-2 flex items-center">
                                <div class="w-4 h-4 bg-green-600 rounded mr-2"></div>
                                NSE
                            </h3>
                            <p class="text-sm text-gray-700 mb-2"><strong>Eficiencia de Nash-Sutcliffe</strong></p>
                            <div class="bg-white p-3 rounded border text-xs font-mono">
                                NSE = 1 - [Σ(observado - simulado)² / Σ(observado - mean(observado))²]
                            </div>
                            <p class="text-xs text-gray-600 mt-2">
                                Rango: -∞ a 1. Valores > 0.5 indican buen ajuste, > 0.7 muy bueno.
                            </p>
                        </div>

                        <!-- PBIAS -->
                        <div class="bg-indigo-50 border border-indigo-200 rounded-lg p-4">
                            <h3 class="font-semibold text-indigo-800 mb-2 flex items-center">
                                <div class="w-4 h-4 bg-indigo-600 rounded mr-2"></div>
                                PBIAS (%)
                            </h3>
                            <p class="text-sm text-gray-700 mb-2"><strong>Sesgo Porcentual</strong></p>
                            <div class="bg-white p-3 rounded border text-xs font-mono">
                                PBIAS = [(mean(simulado) - mean(observado)) / mean(observado)] × 100
                            </div>
                            <p class="text-xs text-gray-600 mt-2">
                                Bias expresado como porcentaje. Valores cercanos a 0% indican mejor ajuste.
                            </p>
                        </div>

                        <!-- Data Points -->
                        <div class="bg-teal-50 border border-teal-200 rounded-lg p-4">
                            <h3 class="font-semibold text-teal-800 mb-2 flex items-center">
                                <div class="w-4 h-4 bg-teal-600 rounded mr-2"></div>
                                Puntos
                            </h3>
                            <p class="text-sm text-gray-700 mb-2"><strong>Número de Datos</strong></p>
                            <div class="bg-white p-3 rounded border text-xs font-mono">
                                n = cantidad de pares válidos (observado, simulado)
                            </div>
                            <p class="text-xs text-gray-600 mt-2">
                                Cantidad de puntos de datos utilizados en el cálculo de las estadísticas.
                            </p>
                        </div>
                    </div>

                    <!-- Additional Info -->
                    <div class="mt-6 bg-yellow-50 border border-yellow-200 rounded-lg p-4">
                        <h3 class="font-semibold text-yellow-800 mb-2 flex items-center">
                            <svg class="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.98-.833-2.75 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z"></path>
                            </svg>
                            Notas Importantes
                        </h3>
                        <ul class="text-sm text-gray-700 space-y-1">
                            <li>• Las estadísticas se calculan considerando los pesos (peso) si están disponibles</li>
                            <li>• Los puntos con peso = 0 se incluyen en el cálculo pero no contribuyen a las estadísticas</li>
                            <li>• Si existen grupos, se calculan estadísticas separadas para cada grupo</li>
                            <li>• Los valores NaN o nulos se excluyen automáticamente del análisis</li>
                        </ul>
                    </div>
                </div>

                <!-- Modal Footer -->
                <div class="bg-gray-50 px-6 py-3 rounded-b-lg">
                    <div class="flex justify-end">
                        <button id="close-stats-modal-btn" class="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded transition-colors duration-200">
                            Cerrar
                        </button>
                    </div>
                </div>
            </div>
        </div>
    `;
    
    // Add modal to body
    document.body.insertAdjacentHTML('beforeend', modalHTML);
    
    // Add event listeners for closing
    const modal = document.getElementById('stats-info-modal');
    const closeBtn = document.getElementById('close-stats-modal');
    const closeBtnFooter = document.getElementById('close-stats-modal-btn');
    
    const closeModal = () => {
        modal.remove();
    };
    
    closeBtn.addEventListener('click', closeModal);
    closeBtnFooter.addEventListener('click', closeModal);
    
    // Close on background click
    modal.addEventListener('click', (e) => {
        if (e.target === modal) {
            closeModal();
        }
    });
    
    // Close on escape key
    const handleEscape = (e) => {
        if (e.key === 'Escape') {
            closeModal();
            document.removeEventListener('keydown', handleEscape);
        }
    };
    
    document.addEventListener('keydown', handleEscape);
    
    console.log('ℹ️ [ScatterPlot] Statistics info modal displayed');
}

/**
 * Export statistics to CSV file
 */
function exportStatisticsToCSV() {
    if (!scatterState.selectedSheet || !scatterState.modelVersion) {
        alert('Por favor selecciona una hoja y un modelo antes de exportar.');
        return;
    }

    console.log('📤 [ScatterPlot] Starting CSV export process');
    
    // Get the simulation name for the filename
    const simulationName = scatterState.modelVersion || 'simulation';
    const sheetName = scatterState.selectedSheet;
    
    // Check if we have data for the selected sheet
    if (!scatterData[sheetName]) {
        alert('No hay datos disponibles para la hoja seleccionada.');
        return;
    }
    
    // Prepare CSV data
    const csvData = [];
    
    // Add header
    csvData.push([
        'Well',
        'Group', 
        'NRMSE (%)',
        'RMSE',
        'NMAE (%)',
        'MAE',
        'Bias',
        'NSE',
        'PBIAS (%)',
        'Data Points'
    ]);
    
    // Get all wells in the current sheet
    const wells = Object.keys(scatterData[sheetName]).filter(key => key !== '_metadata');
    let exportCount = 0;
    
    // Get sheet metadata to check if grupo data exists
    const sheetMetadata = scatterData[sheetName]['_metadata'] || {};
    const hasGrupoData = sheetMetadata.has_grupo_data || false;
    
    console.log(`📋 [Export] Processing ${wells.length} wells, Has grupo data: ${hasGrupoData}`);
    
    // First, calculate statistics for the current selection if it's a specific well
    if (scatterState.selectedWell && scatterState.selectedWell !== 'all' && scatterState.selectedWell !== '') {
        try {
            // Get data for the currently selected well
            const { obsValues, simValues, wellLabels, dates, grupos, pesos } = getDataPoints(scatterState.selectedWell, sheetName, scatterState.modelVersion);
            
            if (obsValues.length > 0 && simValues.length > 0) {
                // Calculate overall statistics for the selected well
                const stats = calculateStatistics(obsValues, simValues, pesos);
                
                // Calculate group statistics if grupos are available
                const groupStats = calculateGroupStatistics(obsValues, simValues, pesos, grupos);
                
                if (groupStats && Object.keys(groupStats).length > 1) {
                    // Export group-by-group statistics for the selected well
                    Object.entries(groupStats).forEach(([grupo, groupStat]) => {
                        csvData.push([
                            scatterState.selectedWell,
                            grupo || 'Sin Grupo',
                            (groupStat.nrmse * 100).toFixed(1),
                            groupStat.rmse.toFixed(3),
                            (groupStat.nmae * 100).toFixed(1),
                            groupStat.mae.toFixed(3),
                            groupStat.bias.toFixed(3),
                            groupStat.nse.toFixed(3),
                            groupStat.pbias.toFixed(1),
                            groupStat.n
                        ]);
                    });
                } else {
                    // Export well-level statistics for the selected well
                    const mainGroup = grupos.length > 0 ? (grupos[0] || 'Sin Grupo') : 'Sin Grupo';
                    csvData.push([
                        scatterState.selectedWell,
                        mainGroup,
                        (stats.nrmse * 100).toFixed(1),
                        stats.rmse.toFixed(3),
                        (stats.nmae * 100).toFixed(1),
                        stats.mae.toFixed(3),
                        stats.bias.toFixed(3),
                        stats.nse.toFixed(3),
                        stats.pbias.toFixed(1),
                        stats.n
                    ]);
                }
                
                exportCount++;
            }
        } catch (error) {
            console.error(`❌ [Export] Error processing selected well ${scatterState.selectedWell}:`, error);
        }
    } else {
        // Process all wells individually
        wells.forEach(wellName => {
            try {
                // Get data for this specific well
                const { obsValues, simValues, wellLabels, dates, grupos, pesos } = getDataPoints(wellName, sheetName, scatterState.modelVersion);
                
                if (obsValues.length === 0 || simValues.length === 0) {
                    console.warn(`⚠️ [Export] No data for well ${wellName}`);
                    return;
                }
                
                // Calculate statistics for this well
                const stats = calculateStatistics(obsValues, simValues, pesos);
                
                // Calculate group statistics if grupos are available
                const groupStats = calculateGroupStatistics(obsValues, simValues, pesos, grupos);
                
                if (groupStats && Object.keys(groupStats).length > 1) {
                    // Export group-by-group statistics
                    Object.entries(groupStats).forEach(([grupo, groupStat]) => {
                        csvData.push([
                            wellName,
                            grupo || 'Sin Grupo',
                            (groupStat.nrmse * 100).toFixed(1),
                            groupStat.rmse.toFixed(3),
                            (groupStat.nmae * 100).toFixed(1),
                            groupStat.mae.toFixed(3),
                            groupStat.bias.toFixed(3),
                            groupStat.nse.toFixed(3),
                            groupStat.pbias.toFixed(1),
                            groupStat.n
                        ]);
                    });
                } else {
                    // Export well-level statistics
                    const mainGroup = grupos.length > 0 ? (grupos[0] || 'Sin Grupo') : 'Sin Grupo';
                    csvData.push([
                        wellName,
                        mainGroup,
                        (stats.nrmse * 100).toFixed(1),
                        stats.rmse.toFixed(3),
                        (stats.nmae * 100).toFixed(1),
                        stats.mae.toFixed(3),
                        stats.bias.toFixed(3),
                        stats.nse.toFixed(3),
                        stats.pbias.toFixed(1),
                        stats.n
                    ]);
                }
                
                exportCount++;
                
            } catch (error) {
                console.error(`❌ [Export] Error processing well ${wellName}:`, error);
            }
        });
    }
    
    // Also add overall statistics for all wells combined if we have "all" selected
    if (scatterState.selectedWell === 'all') {
        try {
            // Get combined data for all wells
            const { obsValues, simValues, wellLabels, dates, grupos, pesos } = getDataPoints('all', sheetName, scatterState.modelVersion);
            
            if (obsValues.length > 0 && simValues.length > 0) {
                // Calculate overall statistics
                const overallStats = calculateStatistics(obsValues, simValues, pesos);
                
                // Calculate group statistics for all data
                const overallGroupStats = calculateGroupStatistics(obsValues, simValues, pesos, grupos);
                
                if (overallGroupStats && Object.keys(overallGroupStats).length > 1) {
                    // Add overall group statistics
                    Object.entries(overallGroupStats).forEach(([grupo, groupStat]) => {
                        csvData.push([
                            'TOTAL (All Wells)',
                            grupo || 'Sin Grupo',
                            (groupStat.nrmse * 100).toFixed(1),
                            groupStat.rmse.toFixed(3),
                            (groupStat.nmae * 100).toFixed(1),
                            groupStat.mae.toFixed(3),
                            groupStat.bias.toFixed(3),
                            groupStat.nse.toFixed(3),
                            groupStat.pbias.toFixed(1),
                            groupStat.n
                        ]);
                    });
                }
                
                // Add overall statistics
                csvData.push([
                    'TOTAL (All Wells)',
                    'Overall',
                    (overallStats.nrmse * 100).toFixed(1),
                    overallStats.rmse.toFixed(3),
                    (overallStats.nmae * 100).toFixed(1),
                    overallStats.mae.toFixed(3),
                    overallStats.bias.toFixed(3),
                    overallStats.nse.toFixed(3),
                    overallStats.pbias.toFixed(1),
                    overallStats.n
                ]);
            }
        } catch (error) {
            console.error(`❌ [Export] Error processing overall statistics:`, error);
        }
    }
    
    if (csvData.length <= 1) {
        alert('No hay datos de estadísticas para exportar.');
        return;
    }
    
    // Convert to CSV string
    const csvContent = csvData.map(row => 
        row.map(cell => 
            typeof cell === 'string' && (cell.includes(',') || cell.includes('"')) 
                ? `"${cell.replace(/"/g, '""')}"` 
                : cell
        ).join(',')
    ).join('\n');
    
    // Create and download file
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    
    if (link.download !== undefined) {
        const url = URL.createObjectURL(blob);
        link.setAttribute('href', url);
        link.setAttribute('download', `Stats_${simulationName}.csv`);
        link.style.visibility = 'hidden';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        
        console.log(`✅ [Export] Successfully exported statistics for ${exportCount} wells to Stats_${simulationName}.csv`);
        
        // Show success message
        const exportBtn = document.getElementById('export-stats-btn');
        if (exportBtn) {
            const originalText = exportBtn.innerHTML;
            exportBtn.innerHTML = `
                <svg class="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"></path>
                </svg>
                <span>Exportado</span>
            `;
            exportBtn.classList.remove('bg-green-500', 'hover:bg-green-600');
            exportBtn.classList.add('bg-emerald-500');
            
            setTimeout(() => {
                exportBtn.innerHTML = originalText;
                exportBtn.classList.remove('bg-emerald-500');
                exportBtn.classList.add('bg-green-500', 'hover:bg-green-600');
            }, 2000);
        }
        
    } else {
        alert('La descarga automática no está disponible en este navegador.');
    }
}

// Add modern styles
const styleElement = document.createElement('style');
styleElement.textContent = `
    /* Modern container styling */
    .scatter-plot-container {
        background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
        border-radius: 12px;
        box-shadow: 0 10px 30px rgba(0,0,0,0.1);
        overflow: hidden;
    }
    
    /* Modern form controls */
    .modern-select {
        background: white;
        border: 2px solid #e2e8f0;
        border-radius: 12px;
        padding: 12px 16px;
        transition: all 0.2s ease;
        font-weight: 500;
    }
    
    .modern-select:focus {
        border-color: #3b82f6;
        box-shadow: 0 0 0 3px rgba(59, 130, 246, 0.1);
        outline: none;
    }
    
    .modern-select:hover {
        border-color: #cbd5e0;
    }
    
    /* Modern toggle switch */
    .modern-toggle {
        position: relative;
        display: inline-block;
        width: 60px;
        height: 34px;
    }
    
    .modern-toggle input {
        opacity: 0;
        width: 0;
        height: 0;
    }
    
    .slider {
        position: absolute;
        cursor: pointer;
        top: 0;
        left: 0;
        right: 0;
        bottom: 0;
        background-color: #ccc;
        transition: .4s;
        border-radius: 34px;
    }
    
    .slider:before {
        position: absolute;
        content: "";
        height: 26px;
        width: 26px;
        left: 4px;
        bottom: 4px;
        background-color: white;
        transition: .4s;
        border-radius: 50%;
    }
    
    input:checked + .slider {
        background-color: #3b82f6;
    }
    
    input:checked + .slider:before {
        transform: translateX(26px);
    }
    
    /* Statistics cards */
    .stats-card {
        background: white;
        border-radius: 12px;
        padding: 20px;
        box-shadow: 0 4px 12px rgba(0,0,0,0.05);
        border: 1px solid #e2e8f0;
    }
    
    .stats-grid {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(120px, 1fr));
        gap: 16px;
    }
    
    .stat-item {
        text-align: center;
        padding: 12px;
        background: linear-gradient(135deg, #f8fafc 0%, #f1f5f9 100%);
        border-radius: 8px;
        border: 1px solid #e2e8f0;
    }
    
    .stat-label {
        font-size: 12px;
        font-weight: 600;
        color: #64748b;
        text-transform: uppercase;
        letter-spacing: 0.5px;
        margin-bottom: 4px;
    }
    
    .stat-value {
        font-size: 18px;
        font-weight: 700;
        color: #1e293b;
    }
    
    /* Chart container */
    .chart-container {
        background: white;
        border-radius: 12px;
        box-shadow: 0 4px 12px rgba(0,0,0,0.05);
        border: 1px solid #e2e8f0;
        overflow: hidden;
    }
    
    /* Loading and empty states */
    .empty-state {
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        padding: 60px 20px;
        color: #64748b;
    }
    
    .empty-state svg {
        width: 80px;
        height: 80px;
        margin-bottom: 16px;
        opacity: 0.5;
    }
    
    .empty-state h3 {
        font-size: 18px;
        font-weight: 600;
        margin-bottom: 8px;
        color: #374151;
    }
    
    .empty-state p {
        font-size: 14px;
        text-align: center;
        max-width: 300px;
    }
    
    /* Animations */
    @keyframes fadeIn {
        from { opacity: 0; transform: translateY(10px); }
        to { opacity: 1; transform: translateY(0); }
    }
    
    .fade-in {
        animation: fadeIn 0.3s ease-out;
    }
    
    /* Responsive improvements */
    @media (max-width: 768px) {
        .stats-grid {
            grid-template-columns: repeat(2, 1fr);
        }
        
        .modern-select {
            padding: 10px 12px;
            font-size: 14px;
        }
    }
`;
document.head.appendChild(styleElement);

// Make the module available globally
window.ScatterPlotCharts = ScatterPlotCharts; 

/**
 * Stores the current visibility state of traces/groups
 */
function storeGroupVisibilityState(plotDiv) {
    if (!plotDiv || !plotDiv.data) return;
    
    const visibility = {};
    plotDiv.data.forEach((trace, index) => {
        if (trace.name && trace.name !== 'Línea 1:1') {
            // Extract group name (remove everything after <br> and handle the new format)
            const groupName = trace.name.split('<br>')[0];
            visibility[groupName] = trace.visible !== false && trace.visible !== 'legendonly';
            console.log(`📊 [ScatterPlot] Storing visibility for group "${groupName}": ${visibility[groupName]}`);
        }
    });
    
    scatterState.groupVisibility = visibility;
    console.log('📊 [ScatterPlot] Stored group visibility state:', visibility);
}

/**
 * Restores the visibility state of traces/groups
 */
function restoreGroupVisibilityState(plotDiv) {
    if (!plotDiv || !plotDiv.data || Object.keys(scatterState.groupVisibility).length === 0) {
        console.log('📊 [ScatterPlot] No group visibility state to restore');
        return;
    }
    
    console.log('📊 [ScatterPlot] Restoring group visibility state:', scatterState.groupVisibility);
    
    const update = { visible: [] };
    let hasChanges = false;
    
    plotDiv.data.forEach((trace, index) => {
        if (trace.name && trace.name !== 'Línea 1:1') {
            // Extract group name (remove everything after <br> and handle the new format)
            const groupName = trace.name.split('<br>')[0];
            const shouldBeVisible = scatterState.groupVisibility[groupName];
            
            console.log(`📊 [ScatterPlot] Checking group "${groupName}": stored visibility = ${shouldBeVisible}`);
            
            if (shouldBeVisible === false) {
                update.visible[index] = 'legendonly';
                hasChanges = true;
                console.log(`📊 [ScatterPlot] Setting group "${groupName}" to legendonly`);
            } else {
                update.visible[index] = true;
            }
        } else {
            // Always keep reference line visible
            update.visible[index] = true;
        }
    });
    
    if (hasChanges) {
        Plotly.restyle(plotDiv, update).then(() => {
            console.log('📊 [ScatterPlot] Restored group visibility state successfully');
        }).catch(error => {
            console.warn('⚠️ [ScatterPlot] Error restoring group visibility:', error);
        });
    } else {
        console.log('📊 [ScatterPlot] No visibility changes needed');
    }
}

/**
 * Forces chart resize - fixes shrinking issue when switching tabs
 */
function forceChartResize() {
    const chartContainer = document.getElementById('scatter-chart-container');
    if (!chartContainer) return;
    
    const chartDiv = chartContainer.querySelector('div[class*="plotly"]');
    if (chartDiv && chartDiv._fullLayout) {
        // Force Plotly to resize
        setTimeout(() => {
            Plotly.Plots.resize(chartDiv).then(() => {
                console.log('📊 [ScatterPlot] Chart resized successfully');
            }).catch(error => {
                console.warn('⚠️ [ScatterPlot] Chart resize warning:', error);
            });
        }, 100);
    }
}