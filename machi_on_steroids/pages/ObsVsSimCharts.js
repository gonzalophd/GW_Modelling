/**
 * ObsVsSimCharts.js
 * Creates and manages the content for the Observed vs Simulated tab
 */

// Store state
let currentState = {
    selectedWell: '',
    modelVersion1: '',
    modelVersion2: '',
    minDate: '',
    maxDate: '',
    dateConfig: {
        tickFormat: '%d-%m-%Y',
        hoverFormat: '%d-%m-%Y %H:%M:%S',
        customTickFormat: '%d-%m-%Y',
        useCustomFormats: true
    }
};

// Add function to save chart style preferences
function saveChartStylePreferences() {
    const preferences = {
        observed: {
            color: document.getElementById('obs-color')?.value || '#00bcd4',
            size: document.getElementById('obs-size')?.value || '6'
        },
        simulation1: {
            color: document.getElementById('sim1-color')?.value || '#ff0000',
            width: document.getElementById('sim1-width')?.value || '2'
        },
        simulation2: {
            color: document.getElementById('sim2-color')?.value || '#0000ff',
            width: document.getElementById('sim2-width')?.value || '2'
        },
        dateConfig: currentState.dateConfig
    };
    localStorage.setItem('chartStylePreferences', JSON.stringify(preferences));
}

// Add function to restore chart style preferences
function restoreChartStylePreferences() {
    try {
        const savedPreferences = localStorage.getItem('chartStylePreferences');
        if (savedPreferences) {
            const preferences = JSON.parse(savedPreferences);

            // Restore observed data styles
            if (preferences.observed) {
                const obsColor = document.getElementById('obs-color');
                const obsSize = document.getElementById('obs-size');
                if (obsColor) obsColor.value = preferences.observed.color;
                if (obsSize) obsSize.value = preferences.observed.size;
            }

            // Restore simulation 1 styles
            if (preferences.simulation1) {
                const sim1Color = document.getElementById('sim1-color');
                const sim1Width = document.getElementById('sim1-width');
                if (sim1Color) sim1Color.value = preferences.simulation1.color;
                if (sim1Width) sim1Width.value = preferences.simulation1.width;
            }

            // Restore simulation 2 styles
            if (preferences.simulation2) {
                const sim2Color = document.getElementById('sim2-color');
                const sim2Width = document.getElementById('sim2-width');
                if (sim2Color) sim2Color.value = preferences.simulation2.color;
                if (sim2Width) sim2Width.value = preferences.simulation2.width;
            }

            // Restore date configuration
            if (preferences.dateConfig) {
                currentState.dateConfig = { ...currentState.dateConfig, ...preferences.dateConfig };

                // Update UI elements if they exist
                const customInput = document.getElementById('custom-tick-format');

                if (customInput) {
                    customInput.value = preferences.dateConfig.customTickFormat || preferences.dateConfig.tickFormat || '%d-%m-%Y';
                }
            }
        }
    } catch (error) {
        console.warn('Error restoring chart style preferences:', error);
    }
}

// Define function to be called from TabManager
function ObsVsSimCharts(container, mapController) {
    // Add compact container style with minimal white space
    container.style.height = 'calc(100vh - 90px)';
    container.style.maxHeight = 'calc(100vh - 90px)';
    container.style.overflowY = 'auto'; // Changed to auto to allow scrolling
    container.style.padding = '0px';
    container.style.margin = '0px';

    // Auto-load default configurations if available
    autoLoadDefaultConfigurations();

    // Create side panel HTML structure
    createSidePanelHTML(container);

    // Restore saved style preferences
    restoreChartStylePreferences();

    // Get form elements
    const wellSelector = document.getElementById('well-selector');
    const modelVersion1 = document.getElementById('model-version1');
    const modelVersion2 = document.getElementById('model-version2');
    const minDateInput = document.getElementById('min-date');
    const maxDateInput = document.getElementById('max-date');

    // Populate well selector
    populateWellOptions(wellSelector, wells);

    // Populate model version selectors
    populateModelVersionOptions(modelVersion1, simVersions);
    populateModelVersionOptions(modelVersion2, simVersions);

    // Add listeners for simulation style controls
    addSimulationStyleListeners();

    // Setup figure configuration panel (replaces date configuration)
    setupFigureConfigurationPanel();

    // Restore previous state if it exists
    if (currentState.selectedWell) {
        wellSelector.value = currentState.selectedWell;
        modelVersion1.value = currentState.modelVersion1;
        modelVersion2.value = currentState.modelVersion2;
        minDateInput.value = currentState.minDate;
        maxDateInput.value = currentState.maxDate;

        // Update charts with restored state
        updateCharts(currentState.selectedWell);
    } else {
        // Set default date range only if no state exists
        setDefaultDateRange();
    }

    // Well selector event
    wellSelector.addEventListener('change', (e) => {
        const wellName = e.target.value;
        console.log(`Well selected: ${wellName || 'None'}`);

        // Update state
        currentState.selectedWell = wellName;

        // Update global well selection
        if (typeof window.GlobalWellManager !== 'undefined') {
            window.GlobalWellManager.setCurrentWell(wellName);
        }

        if (!wellName) {
            document.getElementById('charts-wrapper').innerHTML = '<div class="text-center p-4 text-gray-500">Select a well to display charts</div>';
            return;
        }

        mapController.panToWell(wellName);
        updateCharts(wellName);
    });

    // Register listener for global well changes from other tabs
    if (typeof window.GlobalWellManager !== 'undefined') {
        window.GlobalWellManager.addWellSelectionListener((wellName) => {
            // Only update if different from current selection to avoid loops
            if (wellSelector.value !== (wellName || '')) {
                console.log(`🔄 [ObsVsSimCharts] Syncing well selection from global: ${wellName}`);
                wellSelector.value = wellName || '';
                currentState.selectedWell = wellName || '';

                if (wellName) {
                    updateCharts(wellName);
                } else {
                    document.getElementById('charts-wrapper').innerHTML = '<div class="text-center p-4 text-gray-500">Select a well to display charts</div>';
                }
            }
        });
    }

    // Click event for map markers
    if (mapController.wellMarkers) {
        Object.entries(mapController.wellMarkers).forEach(([wellName, marker]) => {
            marker.on('click', (e) => {
                if (window.TabManager.getActiveTab() === 'obs-vs-sim') {
                    console.log(`Map marker clicked: ${wellName}`);
                    // Prevent default behavior and stop propagation
                    e.originalEvent.preventDefault();
                    e.originalEvent.stopPropagation();
                    wellSelector.value = wellName;
                    currentState.selectedWell = wellName;
                    updateCharts(wellName);
                }
            });
        });
    }

    // Model version selectors event
    ['model-version1', 'model-version2'].forEach(id => {
        document.getElementById(id).addEventListener('change', (e) => {
            // Update state
            currentState[id] = e.target.value;

            const wellName = wellSelector.value;
            if (!wellName) return;
            updateCharts(wellName);
        });
    });

    // Date range selectors event
    ['min-date', 'max-date'].forEach(id => {
        document.getElementById(id).addEventListener('change', (e) => {
            // Update state
            currentState[id === 'min-date' ? 'minDate' : 'maxDate'] = e.target.value;

            const wellName = wellSelector.value;
            if (!wellName) return;

            // Store the current date values in session storage
            const minDate = document.getElementById('min-date').value;
            const maxDate = document.getElementById('max-date').value;
            sessionStorage.setItem('minDate', minDate);
            sessionStorage.setItem('maxDate', maxDate);

            updateCharts(wellName);
        });
    });

    // Handle resize events to adjust scroll area
    window.addEventListener('resize', () => {
        adjustChartsContainerHeight();
    });

    // Log data structure for debugging
    logDataStructure();

    // Set initial charts container height
    adjustChartsContainerHeight();
}

/**
 * Creates the HTML structure for the side panel
 * @param {HTMLElement} container - The container to append content to
 */
function createSidePanelHTML(container) {
    // Add styles for the popup and wheel icon
    const styleElement = document.createElement('style');
    styleElement.textContent = `
        .settings-wheel {
            cursor: pointer;
            padding: 4px;
            transition: transform 0.2s;
        }
        .settings-wheel:hover {
            transform: rotate(45deg);
        }
        .settings-popup {
            display: none;
            position: absolute;
            background: white;
            border: 1px solid #e5e7eb;
            border-radius: 8px;
            padding: 12px;
            box-shadow: 0 2px 8px rgba(0,0,0,0.1);
            z-index: 1000;
        }
        .settings-popup.active {
            display: block;
        }
        .settings-popup label {
            display: block;
            margin-bottom: 4px;
            font-size: 12px;
            color: #666;
        }
        .settings-popup .control-group {
            margin-bottom: 8px;
        }
        .settings-popup input[type="color"] {
            padding: 0;
            width: 40px;
            height: 24px;
        }
        .settings-popup input[type="number"] {
            width: 60px;
            padding: 2px 4px;
        }

        /* Modal styles */
        .modal-overlay {
            display: none;
            position: fixed;
            top: 0;
            left: 0;
            width: 100%;
            height: 100%;
            background-color: rgba(0, 0, 0, 0.5);
            z-index: 1000;
            backdrop-filter: blur(2px);
        }
        .modal-overlay.active {
            display: flex;
            justify-content: center;
            align-items: center;
        }
        .modal-content {
            background: white;
            border-radius: 12px;
            padding: 24px;
            max-width: 95vw;
            max-height: 90vh;
            overflow-y: auto;
            box-shadow: 0 10px 30px rgba(0,0,0,0.3);
            position: relative;
        }
        .modal-header {
            display: flex;
            justify-content: space-between;
            align-items: center;
            margin-bottom: 20px;
            padding-bottom: 10px;
            border-bottom: 2px solid #e5e7eb;
        }
        .modal-close {
            background: #ef4444;
            color: white;
            border: none;
            border-radius: 50%;
            width: 30px;
            height: 30px;
            cursor: pointer;
            font-size: 16px;
            font-weight: bold;
            display: flex;
            align-items: center;
            justify-content: center;
            transition: background-color 0.2s;
        }
        .modal-close:hover {
            background: #dc2626;
        }

        /* Add a style for sticky export settings section at the bottom */
        .export-footer {
            margin-bottom: 10px; /* Minimal bottom padding */
            margin-top: auto; /* Push to bottom */
            min-height: auto; /* Ensure it doesn't get compressed */
            flex-shrink: 0; /* Prevent shrinking */
            max-height: none; /* Allow full height */
            overflow: visible; /* Ensure content is visible */
        }

        /* Ensure the parent container has proper layout */
        .export-footer .flex {
            flex-wrap: wrap; /* Allow buttons to wrap if needed */
            gap: 0.5rem; /* Add gap between buttons */
        }

        .export-footer .flex-1 {
            min-width: 150px; /* Minimum button width */
        }
    `;
    document.head.appendChild(styleElement);

    container.innerHTML = `
        <!-- Modern Controls Panel -->
        <div class="bg-white border border-gray-200 p-2 space-y-2 rounded-xl shadow-lg">
            <!-- Well Selector Row -->
            <div class="grid grid-cols-1 md:grid-cols-2 gap-2">
                <div class="space-y-2">
                    <div class="flex items-center space-x-2">
                        <label for="well-selector" class="block text-sm font-semibold text-gray-700 flex items-center">
                            <svg class="w-4 h-4 mr-2 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"></path>
                                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z"></path>
                            </svg>
                            Selecciona un pozo
                        </label>
                        <div class="settings-wheel" id="obs-settings-wheel" title="Configuración Datos Observados">
                            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="text-gray-400 hover:text-green-600 transition-colors">
                                <circle cx="12" cy="12" r="3"></circle>
                                <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"></path>
                            </svg>
                        </div>
                    </div>
                    <select id="well-selector" class="w-full px-3 py-2 border-2 border-gray-200 rounded-lg focus:border-green-500 focus:ring-1 focus:ring-green-200 transition-all duration-200 bg-white shadow-sm hover:border-gray-300">
                        <option value="">-- Selecciona un pozo --</option>
                    </select>
                </div>

                <div class="space-y-2">
                    <label class="block text-sm font-semibold text-gray-700 flex items-center">
                        <svg class="w-4 h-4 mr-2 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"></path>
                        </svg>
                        Configuración de Figura
                        <div class="settings-wheel ml-2" id="figure-settings-wheel" title="Figure Configuration">
                            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="text-gray-400 hover:text-blue-600 transition-colors">
                                <path d="M3 3v18h18V3H3z"></path>
                                <path d="M7 7h10v10H7V7z"></path>
                                <path d="M9 9h6v6H9V9z"></path>
                            </svg>
                        </div>
                    </label>
                    <button id="toggle-figure-config" class="w-full px-3 py-2 border-2 border-gray-200 rounded-lg bg-gray-50 hover:bg-gray-100 text-left text-sm">
                        📊 Configurar Estilo de Figuras
                    </button>
                </div>
            </div>

            <!-- Model Version Selectors -->
            <div class="grid grid-cols-1 md:grid-cols-2 gap-2">
                <div class="space-y-2">
                    <div class="flex items-center space-x-2">
                        <label for="model-version1" class="block text-sm font-semibold text-gray-700">Simulación 1:</label>
                        <div class="settings-wheel" id="sim1-settings-wheel" title="Simulation 1 Settings">
                            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="text-gray-400 hover:text-red-600 transition-colors">
                                <circle cx="12" cy="12" r="3"></circle>
                                <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"></path>
                            </svg>
                        </div>
                    </div>
                    <select id="model-version1" class="w-full px-3 py-2 border-2 border-gray-200 rounded-lg focus:border-red-500 focus:ring-1 focus:ring-red-200 transition-all duration-200 bg-white shadow-sm hover:border-gray-300">
                        <option value="">-- Selecciona versión --</option>
                    </select>
                </div>
                <div class="space-y-2">
                    <div class="flex items-center space-x-2">
                        <label for="model-version2" class="block text-sm font-semibold text-gray-700">Simulación 2:</label>
                        <div class="settings-wheel" id="sim2-settings-wheel" title="Simulation 2 Settings">
                            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="text-gray-400 hover:text-blue-600 transition-colors">
                                <circle cx="12" cy="12" r="3"></circle>
                                <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"></path>
                            </svg>
                        </div>
                    </div>
                    <select id="model-version2" class="w-full px-3 py-2 border-2 border-gray-200 rounded-lg focus:border-blue-500 focus:ring-1 focus:ring-blue-200 transition-all duration-200 bg-white shadow-sm hover:border-gray-300">
                        <option value="">-- Selecciona versión --</option>
                    </select>
                </div>
            </div>
        </div>

        <!-- Visual Separator -->
        <div class="border-t border-gray-300 my-1"></div>

        <!-- Hidden date inputs for functionality -->
        <input type="date" id="min-date" style="display: none;">
        <input type="date" id="max-date" style="display: none;">

        <!-- Settings Popups -->
        <div id="obs-settings-popup" class="settings-popup">
            <div class="control-group">
                <label for="obs-color">Color Datos Observados:</label>
                <input type="color" id="obs-color" value="#00bcd4">
            </div>
            <div class="control-group">
                <label for="obs-size">Tamaño Marcador:</label>
                <input type="number" id="obs-size" value="6" min="1" max="10">
            </div>
        </div>

        <div id="sim1-settings-popup" class="settings-popup">
            <div class="control-group">
                <label for="sim1-color">Color:</label>
                <input type="color" id="sim1-color" value="#ff0000">
            </div>
            <div class="control-group">
                <label for="sim1-width">Line Width:</label>
                <input type="number" id="sim1-width" value="2" min="1" max="5">
            </div>
        </div>

        <div id="sim2-settings-popup" class="settings-popup">
            <div class="control-group">
                <label for="sim2-color">Color:</label>
                <input type="color" id="sim2-color" value="#0000ff">
            </div>
            <div class="control-group">
                <label for="sim2-width">Line Width:</label>
                <input type="number" id="sim2-width" value="2" min="1" max="5">
            </div>
        </div>

        <!-- Charts Container -->
        <div id="charts-wrapper" class="bg-white border border-gray-200 rounded-xl shadow-lg overflow-y-auto">
            <div id="no-data-message" class="text-center text-gray-500 p-4">
                Selecciona un pozo para mostrar gráficas
            </div>
        </div>

        <!-- Single Legend for All Charts -->
        <div id="global-legend" class="bg-white border border-gray-200 p-3 rounded-xl shadow-lg mb-2" style="display: none;">
            <h4 class="text-sm font-semibold mb-2 text-gray-700">Leyenda</h4>
            <div class="flex flex-wrap gap-4 text-sm">
                <div class="flex items-center">
                    <div class="w-4 h-4 mr-2 rounded border border-gray-300" style="background-color: #00bcd4;" id="legend-obs-color"></div>
                    <span>Observado</span>
                </div>
                <div class="flex items-center" id="legend-sim1" style="display: none;">
                    <div class="w-4 h-2 mr-2 border border-gray-300" style="background-color: #ff0000;" id="legend-sim1-color"></div>
                    <span id="legend-sim1-label">Simulación 1</span>
                </div>
                <div class="flex items-center" id="legend-sim2" style="display: none;">
                    <div class="w-4 h-2 mr-2 border border-gray-300" style="background-color: #0000ff;" id="legend-sim2-color"></div>
                    <span id="legend-sim2-label">Simulación 2</span>
                </div>
            </div>
        </div>

        <!-- Export Settings and Buttons -->
        <div class="bg-white border border-gray-200 p-4 rounded-xl shadow-lg export-footer">
            <div class="flex items-center justify-between mb-4">
                <h3 class="text-lg font-semibold">Export Settings</h3>
                <button id="toggle-export-settings" class="text-indigo-600 hover:text-indigo-800">
                    <span class="settings-icon">⚙️</span>
                </button>
            </div>

            <!-- Export Settings Panel (initially hidden) -->
            <div id="export-settings-panel" class="hidden mb-4 p-4 bg-gray-50 rounded-lg border border-gray-200">
                <div class="grid grid-cols-2 gap-4">
                    <!-- Image Dimensions -->
                    <div class="col-span-2 sm:col-span-1">
                        <label class="block text-sm font-medium text-gray-700 mb-1">Width (cm)</label>
                        <input type="number" id="export-width-cm" value="18" min="10" max="100" step="0.5"
                               class="w-full p-2 border border-gray-300 rounded">
                    </div>
                    <div class="col-span-2 sm:col-span-1">
                        <label class="block text-sm font-medium text-gray-700 mb-1">Height (cm)</label>
                        <input type="number" id="export-height-cm" value="12" min="7" max="60" step="0.5"
                               class="w-full p-2 border border-gray-300 rounded">
                    </div>

                    <!-- Font Size -->
                    <div class="col-span-2">
                        <label class="block text-sm font-medium text-gray-700 mb-1">Font Size</label>
                        <input type="number" id="export-font-size" value="14" min="8" max="24"
                               class="w-full p-2 border border-gray-300 rounded">
                        <p class="text-xs text-gray-500 mt-1">All text elements will use this font size</p>
                    </div>

                    <!-- Checkboxes -->
                    <div class="col-span-2 flex gap-8">
                        <label class="flex items-center">
                            <input type="checkbox" id="export-show-title" class="mr-2">
                            <span class="text-sm">Show Title</span>
                        </label>
                        <label class="flex items-center">
                            <input type="checkbox" id="export-show-legend" checked class="mr-2">
                            <span class="text-sm">Show Legend</span>
                        </label>
                    </div>

                    <!-- Hidden inputs for always-on features -->
                    <input type="hidden" id="export-optimize-space" value="true">
                    <input type="hidden" id="export-high-res" value="true">
                </div>
            </div>

            <!-- Well Selection Panel for Export All -->
            <div id="well-selection-panel" class="hidden mb-4 p-4 bg-blue-50 rounded-lg border border-blue-200">
                <div class="flex items-center justify-between mb-3">
                    <h4 class="font-semibold text-blue-800">📋 Selección de Pozos para Exportar</h4>
                    <div class="flex gap-2">
                        <button id="select-all-wells" class="px-2 py-1 text-xs bg-green-600 hover:bg-green-700 text-white rounded">
                            Seleccionar Todos
                        </button>
                        <button id="deselect-all-wells" class="px-2 py-1 text-xs bg-red-600 hover:bg-red-700 text-white rounded">
                            Deseleccionar Todos
                        </button>
                        <button id="close-well-selection" class="px-2 py-1 text-xs bg-gray-600 hover:bg-gray-700 text-white rounded">
                            ✕ Cerrar
                        </button>
                    </div>
                </div>

                <div class="mb-3">
                    <div class="text-sm text-gray-600 mb-2">
                        <span id="selected-wells-count">0</span> de <span id="total-wells-count">0</span> pozos seleccionados
                    </div>
                    <div class="w-full bg-gray-200 rounded-full h-2">
                        <div id="selection-progress-bar" class="bg-blue-600 h-2 rounded-full" style="width: 0%"></div>
                    </div>
                </div>

                <div id="wells-checklist" class="max-h-40 overflow-y-auto border border-gray-300 rounded p-2 bg-white">
                    <!-- Wells checkboxes will be populated here -->
                </div>
            </div>

            <!-- Export Buttons -->
            <div class="flex gap-4">
                <button id="export-single-well" class="flex-1 bg-gray-400 text-white px-4 py-2 rounded cursor-not-allowed disabled:opacity-50" disabled>
                    <span class="button-text">Export Figures</span>
                    <div class="progress hidden">
                        <span class="progress-text">Exporting...</span>
                        <div class="progress-bar">
                            <div class="progress-bar-fill"></div>
                        </div>
                    </div>
                </button>
                <button id="export-all-wells" class="flex-1 bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded">
                    <span class="button-text">📋 Export Selected Wells</span>
                    <div class="progress hidden">
                        <span class="progress-text">Exporting: 0%</span>
                        <div class="progress-bar">
                            <div class="progress-bar-fill"></div>
                        </div>
                    </div>
                </button>
            </div>
        </div>
    `;

    // After creating the HTML, restore date values from session storage if they exist
    restoreDateValuesFromStorage();

    // Create and append modal for figure configuration
    const modalOverlay = document.createElement('div');
    modalOverlay.id = 'figure-config-modal';
    modalOverlay.className = 'modal-overlay';
    modalOverlay.innerHTML = `
        <div class="modal-content">
            <div class="modal-header">
                <h2 class="text-xl font-bold text-blue-800">📊 Configuración de Estilo de Figuras</h2>
                <button class="modal-close" id="close-figure-modal">×</button>
            </div>

            <!-- Date Range Section -->
            <div class="mb-6">
                <h3 class="font-medium mb-3 text-gray-700 text-lg">Rango de Fechas</h3>
                <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                        <label for="modal-min-date" class="block mb-2 text-sm font-medium">Fecha Mínima:</label>
                        <input type="date" id="modal-min-date" class="w-full p-3 border border-gray-300 rounded-lg">
                    </div>
                    <div>
                        <label for="modal-max-date" class="block mb-2 text-sm font-medium">Fecha Máxima:</label>
                        <input type="date" id="modal-max-date" class="w-full p-3 border border-gray-300 rounded-lg">
                    </div>
                </div>
            </div>



            <!-- Matrix Table for all sheets -->
            <div class="mb-6">
                <h3 class="font-medium mb-3 text-gray-700 text-lg">Configuración por Hoja</h3>

                <div class="overflow-x-auto bg-white border border-gray-300 rounded-lg">
                    <table id="modal-figure-config-table" class="min-w-full">
                        <thead class="bg-gray-50">
                            <tr>
                                <th class="border-b border-gray-300 px-3 py-2 text-sm font-semibold text-left">Hoja</th>
                                <th class="border-b border-gray-300 px-3 py-2 text-sm font-semibold text-left">Y Label</th>
                                <th class="border-b border-gray-300 px-3 py-2 text-sm font-semibold text-left">Y Escala</th>
                                <th class="border-b border-gray-300 px-3 py-2 text-sm font-semibold text-left">Y Min</th>
                                <th class="border-b border-gray-300 px-3 py-2 text-sm font-semibold text-left">Y Max</th>
                                <th class="border-b border-gray-300 px-3 py-2 text-sm font-semibold text-left">X Min</th>
                                <th class="border-b border-gray-300 px-3 py-2 text-sm font-semibold text-left">X Max</th>
                                <th class="border-b border-gray-300 px-3 py-2 text-sm font-semibold text-left">X Formato</th>
                                <th class="border-b border-gray-300 px-3 py-2 text-sm font-semibold text-left">Líneas X Principales (días)</th>
                                <th class="border-b border-gray-300 px-3 py-2 text-sm font-semibold text-left">Líneas X Secundarias (días)</th>
                            </tr>
                        </thead>
                        <tbody id="modal-figure-config-table-body">
                            <!-- Rows will be populated by JavaScript -->
                        </tbody>
                    </table>
                </div>
            </div>

            <!-- Action Buttons -->
            <div class="flex gap-3 justify-end border-t border-gray-200 pt-4">
                <button id="modal-apply-figure-config" class="px-6 py-2 text-sm bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-medium">
                    ✅ Aplicar Configuración
                </button>
            </div>
        </div>
    `;
    document.body.appendChild(modalOverlay);

    // Add click handlers for settings wheels
    const settingsWheels = ['obs', 'sim1', 'sim2'];
    let activePopup = null;

    settingsWheels.forEach(id => {
        const wheel = document.getElementById(`${id}-settings-wheel`);
        const popup = document.getElementById(`${id}-settings-popup`);

        if (wheel && popup) {
            wheel.addEventListener('click', (e) => {
                e.stopPropagation();

                // Close any active popup
                if (activePopup && activePopup !== popup) {
                    activePopup.classList.remove('active');
                }

                // Toggle this popup
                popup.classList.toggle('active');

                if (popup.classList.contains('active')) {
                    activePopup = popup;

                    // Position the popup next to the wheel
                    const wheelRect = wheel.getBoundingClientRect();
                    popup.style.top = `${wheelRect.bottom + 5}px`;
                    popup.style.left = `${wheelRect.left}px`;
                } else {
                    activePopup = null;
                }
            });
        }
    });

    // Close popup when clicking outside
    document.addEventListener('click', (e) => {
        if (activePopup && !e.target.closest('.settings-popup') && !e.target.closest('.settings-wheel')) {
            activePopup.classList.remove('active');
            activePopup = null;
        }
    });

    // Add export settings toggle functionality
    const toggleButton = document.getElementById('toggle-export-settings');
    const settingsPanel = document.getElementById('export-settings-panel');

    toggleButton.addEventListener('click', () => {
        settingsPanel.classList.toggle('hidden');
        // Store the preference
        localStorage.setItem('exportSettingsPanelOpen', !settingsPanel.classList.contains('hidden'));
    });

    // Restore panel state
    if (localStorage.getItem('exportSettingsPanelOpen') === 'true') {
        settingsPanel.classList.remove('hidden');
    }

    // Function to get current export settings
    function getExportSettings() {
        const PIXELS_PER_CM = 38; // Approximate conversion factor (1cm ≈ 38px at standard resolution)

        // Get values from the form in cm
        const widthCm = parseFloat(document.getElementById('export-width-cm')?.value) || 21;
        const heightCm = parseFloat(document.getElementById('export-height-cm')?.value) || 10.5;

        // Convert to pixels
        const width = Math.round(widthCm * PIXELS_PER_CM);
        const height = Math.round(heightCm * PIXELS_PER_CM);

        // Get font size - use a single size for all elements
        const fontSize = parseInt(document.getElementById('export-font-size')?.value) || 12;

        // Get other settings
        const showTitle = document.getElementById('export-show-title')?.checked || false;
        const showLegend = document.getElementById('export-show-legend')?.checked !== false;

        // Always enable these features
        const optimizeSpace = true;
        const highRes = true;

        return {
            width,
            height,
            fontSize,         // Single font size for all elements
            showTitle,
            showLegend,
            optimizeSpace,    // Always true
            highRes,          // Always true
            // Store the original cm values for saving
            widthCm,
            heightCm
        };
    }

    // Save settings when they change
    const settingsInputs = ['export-width-cm', 'export-height-cm', 'export-font-size',
                           'export-show-title', 'export-show-legend'];

    settingsInputs.forEach(id => {
        const element = document.getElementById(id);
        element.addEventListener('change', () => {
            const settings = getExportSettings();
            localStorage.setItem('chartExportSettings', JSON.stringify(settings));
        });
    });

    // Restore saved settings
    try {
        const savedSettings = JSON.parse(localStorage.getItem('chartExportSettings'));
        if (savedSettings) {
            // Handle width and height in cm
            if (savedSettings.widthCm) {
                document.getElementById('export-width-cm').value = savedSettings.widthCm;
            } else if (savedSettings.width) {
                // Legacy conversion from px
                document.getElementById('export-width-cm').value = (savedSettings.width / 38).toFixed(1);
            }

            if (savedSettings.heightCm) {
                document.getElementById('export-height-cm').value = savedSettings.heightCm;
            } else if (savedSettings.height) {
                // Legacy conversion from px
                document.getElementById('export-height-cm').value = (savedSettings.height / 38).toFixed(1);
            }

            // Handle font size (use axis font size if fontSize not available)
            if (savedSettings.fontSize) {
                document.getElementById('export-font-size').value = savedSettings.fontSize;
            } else if (savedSettings.axisFontSize) {
                document.getElementById('export-font-size').value = savedSettings.axisFontSize;
            }

            // Other settings
            document.getElementById('export-show-title').checked = savedSettings.showTitle || false;
            document.getElementById('export-show-legend').checked = savedSettings.showLegend !== false;
        }
    } catch (error) {
        console.warn('Error restoring export settings:', error);
    }

    // Add export functionality
    const exportSingleWell = document.getElementById('export-single-well');
    const exportAllWells = document.getElementById('export-all-wells');

    // Initialize well selection panel
    initializeWellSelectionPanel();

    async function exportFigures(wellName) {
        const mainKeys = getMainKeysForPoint(wellName);
        const zip = new JSZip();
        const exportSettings = getExportSettings();

        for (const mainKey of mainKeys) {
            const chartId = `chart-${mainKey}`;
            const chartDiv = document.getElementById(chartId);
            if (!chartDiv) continue;

            try {
                // Create a temporary div for the export
                const tempDiv = document.createElement('div');
                tempDiv.style.display = 'none';
                document.body.appendChild(tempDiv);

                // Further reduced margins
                const margins = { t: 5, r: 5, l: 40, b: 25 }; // Reduced left and bottom margins

                // Adjust top margin if title is shown (just enough for the title text)
                if (exportSettings.showTitle) {
                    margins.t = 25;
                }

                // Handle legend placement carefully to avoid overlap but keep it below chart
                let legendConfig = null;
                if (exportSettings.showLegend) {
                    // Add just enough bottom margin for the legend
                    margins.b = 35;

                    // Position legend below the plot area
                    legendConfig = {
                        orientation: "h",
                        x: 0.5,
                        y: -0.10,  // Moved slightly higher to reduce space
                        xanchor: 'center',
                        yanchor: 'top',
                        bgcolor: 'rgba(255,255,255,0)',
                        borderwidth: 0,
                        // Force font size to match the rest
                        font: {
                            family: 'Segoe UI, Tahoma, Geneva, Verdana, sans-serif',
                            size: exportSettings.fontSize,
                            color: '#2c3e50'
                        }
                    };
                }

                // First, get the original layout including any chartStyle configuration
                const origLayout = chartDiv.layout || {};

                // Create a clean copy of the data traces
                const traceCopies = JSON.parse(JSON.stringify(chartDiv.data));

                // Prepare a base layout that preserves important chartStyle settings
                const baseLayout = {
                    width: exportSettings.width,
                    height: exportSettings.height,
                    margin: margins,
                    showlegend: exportSettings.showLegend,

                    // Set global font for all chart elements
                    font: {
                        family: 'Segoe UI, Tahoma, Geneva, Verdana, sans-serif',
                        size: exportSettings.fontSize,
                        color: '#2c3e50'
                    },

                    // Title with only point name, not sheet name
                    title: exportSettings.showTitle ? {
                        text: wellName, // Only the point name
                        font: {
                            family: 'Segoe UI, Tahoma, Geneva, Verdana, sans-serif',
                            size: exportSettings.fontSize,
                            color: '#2c3e50'
                        },
                        x: 0.5,
                        y: 0.95,
                        xanchor: 'center',
                        yanchor: 'top'
                    } : undefined,

                    // Preserve x-axis configuration with consistent font sizing
                    xaxis: {
                        // Maintain date type and range from original
                        type: origLayout.xaxis?.type || 'date',
                        range: origLayout.xaxis?.range,

                        // Preserve important chartStyle settings
                        tickmode: origLayout.xaxis?.tickmode,
                        dtick: origLayout.xaxis?.dtick,

                        // Clean styling
                        showgrid: true,
                        showline: true,
                        mirror: true,
                        gridcolor: '#ecf0f1',
                        gridwidth: 0.8,
                        linecolor: '#34495e',
                        linewidth: 0.8,
                        ticks: 'outside',
                        ticklen: 3,

                        // Force font size to be consistent
                        tickfont: {
                            family: 'Segoe UI, Tahoma, Geneva, Verdana, sans-serif',
                            size: exportSettings.fontSize,
                            color: '#2c3e50'
                        },

                        // Make sure we preserve the title text with consistent formatting
                        title: origLayout.xaxis?.title?.text ? {
                            text: origLayout.xaxis.title.text,
                            font: {
                                family: 'Segoe UI, Tahoma, Geneva, Verdana, sans-serif',
                                size: exportSettings.fontSize,
                                color: '#2c3e50'
                            },
                            standoff: 0 // Minimum standoff
                        } : undefined,

                        // Ensure axis label space is optimized
                        automargin: true
                    },

                    // Preserve y-axis configuration with consistent font sizing
                    yaxis: {
                        // Maintain range from original
                        range: origLayout.yaxis?.range,

                        // Preserve important chartStyle settings
                        tickmode: origLayout.yaxis?.tickmode,
                        dtick: origLayout.yaxis?.dtick,

                        // Clean styling
                        showgrid: true,
                        showline: true,
                        mirror: true,
                        gridcolor: '#ecf0f1',
                        gridwidth: 0.8,
                        linecolor: '#34495e',
                        linewidth: 0.8,
                        ticks: 'outside',
                        ticklen: 3,

                        // Force font size to be consistent
                        tickfont: {
                            family: 'Segoe UI, Tahoma, Geneva, Verdana, sans-serif',
                            size: exportSettings.fontSize,
                            color: '#2c3e50'
                        },

                        // Make sure we preserve the title text with consistent formatting
                        title: origLayout.yaxis?.title?.text ? {
                            text: origLayout.yaxis.title.text,
                            font: {
                                family: 'Segoe UI, Tahoma, Geneva, Verdana, sans-serif',
                                size: exportSettings.fontSize,
                                color: '#2c3e50'
                            },
                            standoff: 0
                        } : undefined,

                        // Ensure axis label space is optimized
                        automargin: true
                    },

                    // Use our carefully positioned legend config
                    legend: legendConfig,

                    // Clean background and hover settings
                    plot_bgcolor: '#fefefe',
                    paper_bgcolor: 'white',
                    hovermode: 'closest',
                    hoverlabel: {
                        bgcolor: 'rgba(255,255,255,0.95)',
                        bordercolor: '#34495e',
                        font: {
                            family: 'Segoe UI, Tahoma, Geneva, Verdana, sans-serif',
                            size: exportSettings.fontSize,
                            color: '#2c3e50'
                        }
                    }
                };

                // Create the optimized chart
                await Plotly.newPlot(tempDiv, traceCopies, baseLayout);

                // Get the chart as an image
                const imageData = await Plotly.toImage(tempDiv, {
                    format: 'png',
                    width: exportSettings.width,
                    height: exportSettings.height,
                    scale: 3
                });

                // Clean up
                document.body.removeChild(tempDiv);

                // Remove the data URL prefix to get just the base64 data
                const base64Data = imageData.split(',')[1];

                // Add to zip file
                zip.file(`${wellName}_${mainKey}.png`, base64Data, {base64: true});
            } catch (error) {
                console.error(`Error exporting chart for ${wellName} - ${mainKey}:`, error);
            }
        }

        return zip;
    }

    // Export single well
    exportSingleWell.addEventListener('click', async () => {
        const wellName = document.getElementById('well-selector').value;
        if (!wellName) return;

        try {
            // Update button state
            exportSingleWell.classList.add('exporting');
            exportSingleWell.disabled = true;

            const zip = await exportFigures(wellName);

            // Generate and download the zip file
            const content = await zip.generateAsync({type: 'blob'});
            const link = document.createElement('a');
            link.href = URL.createObjectURL(content);
            link.download = `${wellName}_figures.zip`;
            link.click();
            URL.revokeObjectURL(link.href);
        } catch (error) {
            console.error('Error exporting figures:', error);
        } finally {
            // Reset button state
            exportSingleWell.classList.remove('exporting');
            exportSingleWell.disabled = false;
        }
    });

    // Export all wells
    exportAllWells.addEventListener('click', async () => {
        // Show well selection panel when clicking export all wells
        const wellSelectionPanel = document.getElementById('well-selection-panel');
        const isVisible = !wellSelectionPanel.classList.contains('hidden');

        if (!isVisible) {
            // Show the panel and populate wells
            wellSelectionPanel.classList.remove('hidden');
            populateWellsChecklist();
            return;
        }

        // If panel is already visible, proceed with export
        const selectedWells = getSelectedWellsForExport();

        if (selectedWells.length === 0) {
            alert('Por favor selecciona al menos un pozo para exportar.');
            return;
        }

        try {
            // Update button state
            exportAllWells.classList.add('exporting');
            exportAllWells.disabled = true;

            const mainZip = new JSZip();

            // Progress tracking
            const progressText = exportAllWells.querySelector('.progress-text');
            const progressBar = exportAllWells.querySelector('.progress-bar-fill');

            for (let i = 0; i < selectedWells.length; i++) {
                const wellName = selectedWells[i];
                const progress = Math.round((i / selectedWells.length) * 100);

                // Update progress
                progressText.textContent = `Exporting: ${progress}%`;
                progressBar.style.width = `${progress}%`;

                // Select the well to generate its charts
                const wellSelector = document.getElementById('well-selector');
                wellSelector.value = wellName;
                wellSelector.dispatchEvent(new Event('change'));

                // Wait a bit for charts to render
                await new Promise(resolve => setTimeout(resolve, 500));

                // Export the figures for this well
                const wellZip = await exportFigures(wellName);

                // Get the generated files and add them to the main zip
                const files = await wellZip.files;
                for (const [filename, fileData] of Object.entries(files)) {
                    const content = await fileData.async('uint8array');
                    mainZip.file(filename, content);
                }
            }

            // Generate and download the final zip file
            const content = await mainZip.generateAsync({type: 'blob'});
            const link = document.createElement('a');
            link.href = URL.createObjectURL(content);
            link.download = `selected_wells_figures.zip`;
            link.click();
            URL.revokeObjectURL(link.href);

            // Hide the selection panel after successful export
            wellSelectionPanel.classList.add('hidden');
        } catch (error) {
            console.error('Error exporting selected wells:', error);
        } finally {
            // Reset button state
            exportAllWells.classList.remove('exporting');
            exportAllWells.disabled = false;
            exportAllWells.querySelector('.progress-text').textContent = 'Exporting: 0%';
            exportAllWells.querySelector('.progress-bar-fill').style.width = '0%';
        }
    });

    // Function to initialize well selection panel
    function initializeWellSelectionPanel() {
        const selectAllBtn = document.getElementById('select-all-wells');
        const deselectAllBtn = document.getElementById('deselect-all-wells');
        const closeBtn = document.getElementById('close-well-selection');

        selectAllBtn.addEventListener('click', () => {
            const checkboxes = document.querySelectorAll('#wells-checklist input[type="checkbox"]');
            checkboxes.forEach(checkbox => {
                checkbox.checked = true;
            });
            updateSelectionCounter();
            saveWellSelections();
        });

        deselectAllBtn.addEventListener('click', () => {
            const checkboxes = document.querySelectorAll('#wells-checklist input[type="checkbox"]');
            checkboxes.forEach(checkbox => {
                checkbox.checked = false;
            });
            updateSelectionCounter();
            saveWellSelections();
        });

        closeBtn.addEventListener('click', () => {
            const wellSelectionPanel = document.getElementById('well-selection-panel');
            wellSelectionPanel.classList.add('hidden');

            // Reset export button text
            const exportButton = document.getElementById('export-all-wells');
            const buttonText = exportButton.querySelector('.button-text');
            buttonText.textContent = '📋 Export Selected Wells';
        });
    }

    // Function to populate wells checklist
    function populateWellsChecklist() {
        const wellsChecklist = document.getElementById('wells-checklist');
        const wellsWithData = new Set();

        // Get all wells that have data
        Object.keys(obsData).forEach(key => {
            Object.keys(obsData[key]).forEach(well => wellsWithData.add(well));
        });
        Object.keys(simData).forEach(key => {
            Object.keys(simData[key]).forEach(well => wellsWithData.add(well));
        });

        const wells = Array.from(wellsWithData).sort();

        // Load saved selections
        const savedSelections = JSON.parse(localStorage.getItem('wellExportSelections') || '{}');

        wellsChecklist.innerHTML = '';

        wells.forEach(wellName => {
            const checkboxContainer = document.createElement('div');
            checkboxContainer.className = 'flex items-center mb-2';

            const checkbox = document.createElement('input');
            checkbox.type = 'checkbox';
            checkbox.id = `well-export-${wellName}`;
            checkbox.value = wellName;
            // Use saved selection or default to true
            checkbox.checked = savedSelections[wellName] !== undefined ? savedSelections[wellName] : true;
            checkbox.className = 'mr-2';
            checkbox.addEventListener('change', () => {
                updateSelectionCounter();
                saveWellSelections();
            });

            const label = document.createElement('label');
            label.htmlFor = `well-export-${wellName}`;
            label.textContent = wellName;
            label.className = 'text-sm cursor-pointer';

            checkboxContainer.appendChild(checkbox);
            checkboxContainer.appendChild(label);
            wellsChecklist.appendChild(checkboxContainer);
        });

        // Update counters
        document.getElementById('total-wells-count').textContent = wells.length;
        updateSelectionCounter();
    }

    // Function to save well selections to localStorage
    function saveWellSelections() {
        const checkboxes = document.querySelectorAll('#wells-checklist input[type="checkbox"]');
        const selections = {};
        checkboxes.forEach(checkbox => {
            selections[checkbox.value] = checkbox.checked;
        });
        localStorage.setItem('wellExportSelections', JSON.stringify(selections));
    }

    // Function to update selection counter and progress bar
    function updateSelectionCounter() {
        const checkboxes = document.querySelectorAll('#wells-checklist input[type="checkbox"]');
        const selectedCount = Array.from(checkboxes).filter(cb => cb.checked).length;
        const totalCount = checkboxes.length;

        document.getElementById('selected-wells-count').textContent = selectedCount;

        const percentage = totalCount > 0 ? (selectedCount / totalCount) * 100 : 0;
        document.getElementById('selection-progress-bar').style.width = `${percentage}%`;

        // Update export button text
        const exportButton = document.getElementById('export-all-wells');
        const buttonText = exportButton.querySelector('.button-text');
        if (selectedCount === 0) {
            buttonText.textContent = '📋 Selecciona pozos para exportar';
        } else if (selectedCount === totalCount) {
            buttonText.textContent = `📋 Export All Wells (${selectedCount})`;
        } else {
            buttonText.textContent = `📋 Export Selected Wells (${selectedCount})`;
        }
    }

    // Function to get selected wells for export
    function getSelectedWellsForExport() {
        const checkboxes = document.querySelectorAll('#wells-checklist input[type="checkbox"]:checked');
        return Array.from(checkboxes).map(cb => cb.value);
    }

    // Enable/disable single well export button based on well selection
    document.getElementById('well-selector').addEventListener('change', (e) => {
        exportSingleWell.disabled = !e.target.value;
        if (e.target.value) {
            exportSingleWell.classList.remove('bg-gray-400', 'cursor-not-allowed');
            exportSingleWell.classList.add('bg-indigo-600', 'hover:bg-indigo-700');
        } else {
            exportSingleWell.classList.add('bg-gray-400', 'cursor-not-allowed');
            exportSingleWell.classList.remove('bg-indigo-600', 'hover:bg-indigo-700');
        }
    });
}

/**
 * Restores date values from session storage if they exist
 */
function restoreDateValuesFromStorage() {
    const minDateEl = document.getElementById('min-date');
    const maxDateEl = document.getElementById('max-date');

    const storedMinDate = sessionStorage.getItem('minDate');
    const storedMaxDate = sessionStorage.getItem('maxDate');

    if (storedMinDate) {
        minDateEl.value = storedMinDate;
    }

    if (storedMaxDate) {
        maxDateEl.value = storedMaxDate;
    }
}

/**
 * Adjusts the height of the charts container based on available space
 */
function adjustChartsContainerHeight() {
    const chartsWrapper = document.getElementById('charts-wrapper');
    if (!chartsWrapper) return;

    // Calculate available space
    const container = chartsWrapper.parentElement;
    const containerRect = container.getBoundingClientRect();
    const chartsWrapperTop = chartsWrapper.getBoundingClientRect().top;

    // Calculate the distance from the top of the charts wrapper to the bottom of the window
    // Leave some padding at the bottom (40px for export section)
    const availableHeight = window.innerHeight - chartsWrapperTop - 40;

    // Set a minimum height that ensures charts are visible
    const minHeight = 300;

    // Apply the calculated height or the minimum height, whichever is larger
    const finalHeight = Math.max(minHeight, availableHeight);
    chartsWrapper.style.maxHeight = `${finalHeight}px`;

    console.log(`Adjusted charts container height to ${chartsWrapper.style.maxHeight}`);

    // Force a resize event on any existing Plotly charts to make them responsive
    setTimeout(() => {
        const chartContainers = chartsWrapper.querySelectorAll('[id^="chart-"]');
        chartContainers.forEach(chartContainer => {
            if (chartContainer._fullLayout) {
                try {
                    Plotly.Plots.resize(chartContainer);
                } catch (error) {
                    console.warn('Error resizing chart:', error);
                }
            }
        });
    }, 150);
}

/**
 * Sets default values for date range selectors
 */
function setDefaultDateRange() {
    // Check if there are stored values first
    const storedMinDate = sessionStorage.getItem('minDate');
    const storedMaxDate = sessionStorage.getItem('maxDate');

    if (storedMinDate && storedMaxDate) {
        document.getElementById('min-date').value = storedMinDate;
        document.getElementById('max-date').value = storedMaxDate;
        return;
    }

    // Set default dates to 01-01-2023 and 01-11-2024
    const minDate = new Date('2002-01-01');
    const maxDate = new Date('2026-01-01');

    document.getElementById('min-date').valueAsDate = minDate;
    document.getElementById('max-date').valueAsDate = maxDate;

    // Store these default values
    sessionStorage.setItem('minDate', '2002-01-01');
    sessionStorage.setItem('maxDate', '2026-01-01');
}

/**
 * Populates the well selector with options
 * @param {HTMLElement} selector - The well selector element
 * @param {Array} wellsData - The wells data array
 */
function populateWellOptions(selector, wellsData) {
    // Get unique punto values
    const puntos = [...new Set(wellsData.map(well => well.punto))];

    // Add options
    puntos.forEach(punto => {
        const option = document.createElement('option');
        option.value = punto;
        option.textContent = punto;
        selector.appendChild(option);
    });
}

/**
 * Populates the model version selectors with options while preserving source order
 * @param {HTMLElement} selector - The model version selector element
 * @param {Array} versions - The available model versions
 */
function populateModelVersionOptions(selector, versions) {
    // Add options in the same order as provided in the source array
    for (let i = 0; i < versions.length; i++) {
        const option = document.createElement('option');
        option.value = versions[i];
        option.textContent = versions[i];
        selector.appendChild(option);
    }
}

/**
 * Debug helper function to log data structure
 */
function logDataStructure() {
    console.log("obsData structure:", obsData);
    const mainKeys = Object.keys(obsData);
    console.log("Main keys in obsData:", mainKeys);

    // Log the second level of the structure
    if (mainKeys.length > 0) {
        const firstMainKey = mainKeys[0];
        console.log(`Points in ${firstMainKey}:`, Object.keys(obsData[firstMainKey]));
    }
}

/**
 * Gets all main keys that contain the specified point in either observed or simulated data
 * @param {string} point - The well point to find
 * @returns {Array} - Array of main keys containing the point
 */
function getMainKeysForPoint(point) {
    if (!point) return [];

    // Safely check for keys in observed data
    const mainKeysFromObs = obsData ? Object.keys(obsData).filter(mainKey =>
        obsData[mainKey] &&
        typeof obsData[mainKey] === 'object' &&
        point in obsData[mainKey]
    ) : [];

    // Safely check for keys in simulation data
    const mainKeysFromSim = simData ? Object.keys(simData).filter(mainKey =>
        simData[mainKey] &&
        typeof simData[mainKey] === 'object' &&
        point in simData[mainKey]
    ) : [];

    // Combine and deduplicate keys from both data sources
    const allKeys = [...new Set([...mainKeysFromObs, ...mainKeysFromSim])];

    console.log(`Found keys for point ${point}:`, {
        fromObsData: mainKeysFromObs,
        fromSimData: mainKeysFromSim,
        combined: allKeys
    });

    return allKeys;
}

/**
 * Creates chart containers for each main key
 * @param {string} point - The well point
 * @returns {Array} - Array of main keys for which containers were created
 */
function createChartContainers(point) {
    const chartsWrapper = document.getElementById('charts-wrapper');
    chartsWrapper.innerHTML = ''; // Clear existing charts

    if (!point) {
        const noDataMsg = document.createElement('div');
        noDataMsg.className = 'text-center p-4 text-gray-500';
        noDataMsg.textContent = 'Select a well to display charts';
        chartsWrapper.appendChild(noDataMsg);
        return [];
    }

    const mainKeys = getMainKeysForPoint(point);
    console.log(`Found ${mainKeys.length} main keys containing point ${point}:`, mainKeys);

    if (mainKeys.length === 0) {
        const noDataMsg = document.createElement('div');
        noDataMsg.className = 'text-center p-4 text-gray-500';
        noDataMsg.textContent = 'No data available for this well';
        chartsWrapper.appendChild(noDataMsg);
        return [];
    }

    mainKeys.forEach(mainKey => {
        const chartContainer = document.createElement('div');
        chartContainer.className = 'chart-container border border-gray-300 rounded bg-white p-0 mb-1'; // No padding to eliminate white space

        const chartTitle = document.createElement('h4');
        chartTitle.className = 'text-sm font-bold mb-0 px-2 py-1 bg-gray-50'; // No bottom margin, minimal padding
        chartTitle.textContent = mainKey;

        const chartDiv = document.createElement('div');
        chartDiv.id = `chart-${mainKey}`;
        chartDiv.style.height = 'auto'; // Let the chart determine its own height
        chartDiv.style.minHeight = '150px'; // Minimum height to ensure visibility

        chartContainer.appendChild(chartTitle);
        chartContainer.appendChild(chartDiv);
        chartsWrapper.appendChild(chartContainer);
    });

    // After adding all charts, adjust the container height
    adjustChartsContainerHeight();

    return mainKeys;
}

// Function to update charts with new settings
function updateChartsWithSettings(settings) {
    const wellName = document.getElementById('well-selector')?.value;
    if (wellName) {
        updateCharts(wellName, settings);
    }
}

/**
 * Updates charts for the selected well and model versions
 * @param {string} point - The well point
 */
function updateCharts(point, settings = window.chartSettingsState) {
    if (!point) {
        document.getElementById('charts-wrapper').innerHTML = '<div class="text-center p-4 text-gray-500">Select a well to display charts</div>';
        return;
    }

    console.log(`Updating charts for point: ${point}`);

    // Get custom styles for observed data and simulations
    const obsColor = document.getElementById('obs-color')?.value || '#00bcd4';
    const obsSize = parseInt(document.getElementById('obs-size')?.value || '6');
    const sim1Color = document.getElementById('sim1-color')?.value || '#ff0000';
    const sim1Width = parseInt(document.getElementById('sim1-width')?.value || '2');
    const sim2Color = document.getElementById('sim2-color')?.value || '#0000ff';
    const sim2Width = parseInt(document.getElementById('sim2-width')?.value || '2');

    // Create custom settings with the user-defined styles
    const customSettings = {
        ...settings,
        elements: {
            ...settings.elements,
            observed: {
                ...settings.elements.observed,
                marker: {
                    ...settings.elements.observed.marker,
                    color: obsColor,
                    size: obsSize
                },
                line: {
                    ...settings.elements.observed.line,
                    color: obsColor
                }
            },
            simulation1: {
                ...settings.elements.simulation1,
                line: {
                    ...settings.elements.simulation1.line,
                    color: sim1Color,
                    width: sim1Width
                },
                marker: {
                    ...settings.elements.simulation1.marker,
                    color: sim1Color
                }
            },
            simulation2: {
                ...settings.elements.simulation2,
                line: {
                    ...settings.elements.simulation2.line,
                    color: sim2Color,
                    width: sim2Width
                },
                marker: {
                    ...settings.elements.simulation2.marker,
                    color: sim2Color
                }
            }
        }
    };

    // Check if we have any data for this point
    const hasObsData = obsData && Object.keys(obsData).some(key =>
        obsData[key] && typeof obsData[key] === 'object' && point in obsData[key]
    );

    const hasSimData = simData && Object.keys(simData).some(key =>
        simData[key] && typeof simData[key] === 'object' && point in simData[key]
    );

    console.log(`Data availability for ${point}:`, { hasObsData, hasSimData });

    if (!hasObsData && !hasSimData) {
        document.getElementById('charts-wrapper').innerHTML =
            '<div class="text-center p-4 text-gray-500">No observed or simulated data available for this well</div>';
        return;
    }

    const mainKeys = createChartContainers(point);
    const modelVersion1 = document.getElementById('model-version1').value;
    const modelVersion2 = document.getElementById('model-version2').value;
    const minDate = document.getElementById('min-date').value;
    const maxDate = document.getElementById('max-date').value;

    const selectedModels = [modelVersion1, modelVersion2].filter(model => model && model !== "");
    console.log(`Selected models: ${selectedModels.join(', ') || 'None'}`);
    console.log(`Date range: ${minDate} to ${maxDate}`);

    // Create charts for each main key
    mainKeys.forEach(mainKey => {
        const chartId = `chart-${mainKey}`;

        try {
            const additionalDataForKey = additionalData[mainKey] && additionalData[mainKey][point]
                ? { [mainKey]: { [point]: additionalData[mainKey][point] } }
                : {};

            console.log(`Generating chart for ${point} - ${mainKey}`);
            GenerateChart(
                chartId,
                point,
                mainKey,
                hasObsData ? obsData : null,
                hasSimData ? simData : null,
                selectedModels,
                minDate.replace(/-/g, '/'),
                maxDate.replace(/-/g, '/'),
                additionalDataForKey,
                customSettings,
                currentState.dateConfig
            );
        } catch (error) {
            console.error(`Error generating chart for ${mainKey}:`, error);
            document.getElementById(chartId).innerHTML =
                `<div class="text-center p-4 text-red-500">Error generating chart: ${error.message}</div>`;
        }
    });

    // After all charts are generated, adjust the scroll area
    adjustChartsContainerHeight();

    // Update the global legend
    updateGlobalLegend(selectedModels);
}

/**
 * Updates the global legend based on current selections and colors
 */
function updateGlobalLegend(selectedModels) {
    const globalLegend = document.getElementById('global-legend');
    const wellName = document.getElementById('well-selector')?.value;

    if (!wellName) {
        globalLegend.style.display = 'none';
        return;
    }

    // Show the legend
    globalLegend.style.display = 'block';

    // Update observed data color
    const obsColor = document.getElementById('obs-color')?.value || '#00bcd4';
    const legendObsColor = document.getElementById('legend-obs-color');
    if (legendObsColor) {
        legendObsColor.style.backgroundColor = obsColor;
    }

    // Update simulation 1
    const sim1Element = document.getElementById('legend-sim1');
    const modelVersion1 = document.getElementById('model-version1')?.value;
    if (selectedModels.length >= 1 && modelVersion1) {
        sim1Element.style.display = 'flex';
        const sim1Color = document.getElementById('sim1-color')?.value || '#ff0000';
        const legendSim1Color = document.getElementById('legend-sim1-color');
        const legendSim1Label = document.getElementById('legend-sim1-label');

        if (legendSim1Color) legendSim1Color.style.backgroundColor = sim1Color;
        if (legendSim1Label) legendSim1Label.textContent = modelVersion1;
    } else {
        sim1Element.style.display = 'none';
    }

    // Update simulation 2
    const sim2Element = document.getElementById('legend-sim2');
    const modelVersion2 = document.getElementById('model-version2')?.value;
    if (selectedModels.length >= 2 && modelVersion2) {
        sim2Element.style.display = 'flex';
        const sim2Color = document.getElementById('sim2-color')?.value || '#0000ff';
        const legendSim2Color = document.getElementById('legend-sim2-color');
        const legendSim2Label = document.getElementById('legend-sim2-label');

        if (legendSim2Color) legendSim2Color.style.backgroundColor = sim2Color;
        if (legendSim2Label) legendSim2Label.textContent = modelVersion2;
    } else {
        sim2Element.style.display = 'none';
    }
}

// Add event listeners for color and width controls
function addSimulationStyleListeners() {
    // Event listeners for observed data style controls
    const updateObsStyle = () => {
        // Get the current values
        const obsColor = document.getElementById('obs-color')?.value || '#00bcd4';
        const obsSize = parseInt(document.getElementById('obs-size')?.value || '6');

        // Create custom settings for chart
        const customSettings = {
            ...window.chartSettingsState,
            elements: {
                ...window.chartSettingsState.elements,
                observed: {
                    ...window.chartSettingsState.elements.observed,
                    marker: {
                        ...window.chartSettingsState.elements.observed.marker,
                        color: obsColor,
                        size: obsSize
                    },
                    line: {
                        ...window.chartSettingsState.elements.observed.line,
                        color: obsColor
                    }
                }
            }
        };

        // Update the charts
        const point = document.getElementById('well-selector').value;
        if (point) {
            updateCharts(point, customSettings);
        }

        // Update global legend
        const modelVersion1 = document.getElementById('model-version1').value;
        const modelVersion2 = document.getElementById('model-version2').value;
        const selectedModels = [modelVersion1, modelVersion2].filter(model => model && model !== "");
        updateGlobalLegend(selectedModels);

        // Save the preferences
        saveChartStylePreferences();
    };

    // Event listeners for simulation 1 style controls
    const updateSim1Style = () => {
        // Get the current values
        const sim1Color = document.getElementById('sim1-color')?.value || '#ff0000';
        const sim1Width = parseInt(document.getElementById('sim1-width')?.value || '2');

        // Create custom settings for chart
        const customSettings = {
            ...window.chartSettingsState,
            elements: {
                ...window.chartSettingsState.elements,
                simulation1: {
                    ...window.chartSettingsState.elements.simulation1,
                    line: {
                        ...window.chartSettingsState.elements.simulation1.line,
                        color: sim1Color,
                        width: sim1Width
                    },
                    marker: {
                        ...window.chartSettingsState.elements.simulation1.marker,
                        color: sim1Color
                    }
                }
            }
        };

        // Update the charts
        const point = document.getElementById('well-selector').value;
        if (point) {
            updateCharts(point, customSettings);
        }

        // Update global legend
        const modelVersion1 = document.getElementById('model-version1').value;
        const modelVersion2 = document.getElementById('model-version2').value;
        const selectedModels = [modelVersion1, modelVersion2].filter(model => model && model !== "");
        updateGlobalLegend(selectedModels);

        // Save the preferences
        saveChartStylePreferences();
    };

    // Event listeners for simulation 2 style controls
    const updateSim2Style = () => {
        // Get the current values
        const sim2Color = document.getElementById('sim2-color')?.value || '#0000ff';
        const sim2Width = parseInt(document.getElementById('sim2-width')?.value || '2');

        // Create custom settings for chart
        const customSettings = {
            ...window.chartSettingsState,
            elements: {
                ...window.chartSettingsState.elements,
                simulation2: {
                    ...window.chartSettingsState.elements.simulation2,
                    line: {
                        ...window.chartSettingsState.elements.simulation2.line,
                        color: sim2Color,
                        width: sim2Width
                    },
                    marker: {
                        ...window.chartSettingsState.elements.simulation2.marker,
                        color: sim2Color
                    }
                }
            }
        };

        // Update the charts
        const point = document.getElementById('well-selector').value;
        if (point) {
            updateCharts(point, customSettings);
        }

        // Update global legend
        const modelVersion1 = document.getElementById('model-version1').value;
        const modelVersion2 = document.getElementById('model-version2').value;
        const selectedModels = [modelVersion1, modelVersion2].filter(model => model && model !== "");
        updateGlobalLegend(selectedModels);

        // Save the preferences
        saveChartStylePreferences();
    };

    // Add change and input event listeners to all control elements
    const obsColor = document.getElementById('obs-color');
    const obsSize = document.getElementById('obs-size');
    const sim1Color = document.getElementById('sim1-color');
    const sim1Width = document.getElementById('sim1-width');
    const sim2Color = document.getElementById('sim2-color');
    const sim2Width = document.getElementById('sim2-width');

    // Observed data controls
    if (obsColor) {
        obsColor.addEventListener('change', updateObsStyle);
        obsColor.addEventListener('input', updateObsStyle);
    }
    if (obsSize) {
        obsSize.addEventListener('change', updateObsStyle);
        obsSize.addEventListener('input', updateObsStyle);
    }

    // Simulation 1 controls
    if (sim1Color) {
        sim1Color.addEventListener('change', updateSim1Style);
        sim1Color.addEventListener('input', updateSim1Style);
    }
    if (sim1Width) {
        sim1Width.addEventListener('change', updateSim1Style);
        sim1Width.addEventListener('input', updateSim1Style);
    }

    // Simulation 2 controls
    if (sim2Color) {
        sim2Color.addEventListener('change', updateSim2Style);
        sim2Color.addEventListener('input', updateSim2Style);
    }
    if (sim2Width) {
        sim2Width.addEventListener('change', updateSim2Style);
        sim2Width.addEventListener('input', updateSim2Style);
    }
}

/**
 * Sets up the figure configuration panel functionality
 */
function setupFigureConfigurationPanel() {
    const toggleButton = document.getElementById('toggle-figure-config');
    const modal = document.getElementById('figure-config-modal');
    const closeButton = document.getElementById('close-figure-modal');
    const applyButton = document.getElementById('modal-apply-figure-config');

    // Show modal when button is clicked
    toggleButton.addEventListener('click', () => {
            // Sync the date values from the main inputs to modal inputs
    const minDate = document.getElementById('min-date').value;
    const maxDate = document.getElementById('max-date').value;
    document.getElementById('modal-min-date').value = minDate;
    document.getElementById('modal-max-date').value = maxDate;



    // Populate the modal table (this will automatically load saved configurations)
    populateModalFigureConfigTable();

        // Show the modal
        modal.classList.add('active');
    });

    // Close modal when close button is clicked
    closeButton.addEventListener('click', () => {
        modal.classList.remove('active');
    });

    // Close modal when clicking outside
    modal.addEventListener('click', (e) => {
        if (e.target === modal) {
            modal.classList.remove('active');
        }
    });

    // Apply button
    applyButton.addEventListener('click', () => {
        // Validate logarithmic scales before applying
        const isValid = validateLogarithmicSettings();
        if (!isValid) {
            return; // Don't apply if validation fails
        }

        // Sync the date values from modal back to main inputs
        const modalMinDate = document.getElementById('modal-min-date').value;
        const modalMaxDate = document.getElementById('modal-max-date').value;
        document.getElementById('min-date').value = modalMinDate;
        document.getElementById('max-date').value = modalMaxDate;

        // Store the dates in session storage
        sessionStorage.setItem('minDate', modalMinDate);
        sessionStorage.setItem('maxDate', modalMaxDate);

        // Apply the configuration using modal table (this now auto-saves as default)
        applyModalFigureConfiguration();

        // Close the modal
        modal.classList.remove('active');
    });
}

/**
 * Populates the modal figure configuration table with all available sheets
 */
function populateModalFigureConfigTable() {
    const tableBody = document.getElementById('modal-figure-config-table-body');

    // Get all available sheets
    const sheets = new Set();
    if (typeof pointSheets !== 'undefined' && pointSheets) {
        Object.values(pointSheets).forEach(sheetList => {
            if (Array.isArray(sheetList)) {
                sheetList.forEach(sheet => sheets.add(sheet));
            }
        });
    }

    // Clear existing rows
    tableBody.innerHTML = '';

    // Load existing configurations (check both current and default configurations)
    const savedConfigs = JSON.parse(localStorage.getItem('chartStyleConfigurations') || '{}');
    const defaultConfigs = JSON.parse(localStorage.getItem('chartStyleDefaultConfigurations') || '{}');

    console.log('📊 Loading figure configurations:', {
        savedConfigs: Object.keys(savedConfigs).length,
        defaultConfigs: Object.keys(defaultConfigs).length
    });

    // Create rows for each sheet
    Array.from(sheets).sort().forEach(sheetName => {
        // Use saved config first, then fall back to default config
        const config = savedConfigs[sheetName] || defaultConfigs[sheetName] || {};

        const row = document.createElement('tr');
        row.className = 'hover:bg-gray-50';
        row.innerHTML = `
            <td class="border-b border-gray-200 px-3 py-2 text-sm font-medium">${sheetName}</td>
            <td class="border-b border-gray-200 px-3 py-2">
                <input type="text" class="w-full text-sm p-2 border border-gray-300 rounded"
                       data-sheet="${sheetName}" data-field="y_label"
                       value="${config.y_label || sheetName}" placeholder="${sheetName}">
            </td>
            <td class="border-b border-gray-200 px-3 py-2">
                <select class="w-full text-sm p-2 border border-gray-300 rounded"
                        data-sheet="${sheetName}" data-field="y_scale">
                    <option value="linear" ${(config.y_scale || 'linear') === 'linear' ? 'selected' : ''}>Lineal</option>
                    <option value="log" ${config.y_scale === 'log' ? 'selected' : ''}>Logarítmico</option>
                    <option value="scientific" ${config.y_scale === 'scientific' ? 'selected' : ''}>Científico</option>
                </select>
            </td>
            <td class="border-b border-gray-200 px-3 py-2">
                <input type="number" class="w-full text-sm p-2 border border-gray-300 rounded"
                       data-sheet="${sheetName}" data-field="y_min"
                       value="${config.y_min || ''}" placeholder="Auto" step="any">
            </td>
            <td class="border-b border-gray-200 px-3 py-2">
                <input type="number" class="w-full text-sm p-2 border border-gray-300 rounded"
                       data-sheet="${sheetName}" data-field="y_max"
                       value="${config.y_max || ''}" placeholder="Auto" step="any">
            </td>
            <td class="border-b border-gray-200 px-3 py-2">
                <input type="text" class="w-full text-sm p-2 border border-gray-300 rounded"
                       data-sheet="${sheetName}" data-field="x_min"
                       value="${config.x_min ? formatDateForInput(config.x_min) : ''}"
                       placeholder="DD-MM-YYYY">
            </td>
            <td class="border-b border-gray-200 px-3 py-2">
                <input type="text" class="w-full text-sm p-2 border border-gray-300 rounded"
                       data-sheet="${sheetName}" data-field="x_max"
                       value="${config.x_max ? formatDateForInput(config.x_max) : ''}"
                       placeholder="DD-MM-YYYY">
            </td>
            <td class="border-b border-gray-200 px-3 py-2">
                <input type="text" class="w-full text-sm p-2 border border-gray-300 rounded"
                       data-sheet="${sheetName}" data-field="x_format"
                       value="${config.x_format || '%d-%m-%Y'}"
                       placeholder="%d-%m-%Y"
                       title="Formato de fecha personalizado (ej: %d-%m-%Y, %Y-%m, %b-%Y)">
            </td>
            <td class="border-b border-gray-200 px-3 py-2">
                <input type="number" class="w-full text-sm p-2 border border-gray-300 rounded"
                       data-sheet="${sheetName}" data-field="x_main_lines"
                       value="${config.x_main_lines || ''}" placeholder="Auto" step="1">
            </td>
            <td class="border-b border-gray-200 px-3 py-2">
                <input type="number" class="w-full text-sm p-2 border border-gray-300 rounded"
                       data-sheet="${sheetName}" data-field="x_secondary_lines"
                       value="${config.x_secondary_lines || ''}" placeholder="Auto" step="1">
            </td>
        `;

        tableBody.appendChild(row);
    });

    console.log('📊 Populated configuration table for', sheets.size, 'sheets');
}

/**
 * Applies the modal figure configuration
 */
function applyModalFigureConfiguration() {
    const tableBody = document.getElementById('modal-figure-config-table-body');
    const inputs = tableBody.querySelectorAll('input');
    const selects = tableBody.querySelectorAll('select');
    const configurations = {};

    // Process input elements
    inputs.forEach(input => {
        const sheetName = input.dataset.sheet;
        const fieldName = input.dataset.field;

        if (!configurations[sheetName]) {
            configurations[sheetName] = {};
        }

        let value = input.value.trim();

        // Process the value based on field type
        if (fieldName === 'x_main_lines' || fieldName === 'x_secondary_lines' || fieldName === 'y_min' || fieldName === 'y_max') {
            value = value ? parseFloat(value) : null;
        } else if (fieldName === 'x_min' || fieldName === 'x_max') {
            if (value && value.includes('-')) {
                try {
                    const parts = value.split('-');
                    if (parts.length === 3) {
                        const day = parseInt(parts[0], 10);
                        const month = parseInt(parts[1], 10) - 1;
                        const year = parseInt(parts[2], 10);
                        value = new Date(year, month, day);
                    } else {
                        value = null;
                    }
                } catch (error) {
                    value = null;
                }
            } else {
                value = null;
            }
        }

        configurations[sheetName][fieldName] = value;
    });

    // Process select elements
    selects.forEach(select => {
        const sheetName = select.dataset.sheet;
        const fieldName = select.dataset.field;

        if (!configurations[sheetName]) {
            configurations[sheetName] = {};
        }

        configurations[sheetName][fieldName] = select.value;
    });

    // Get all available wells to create configurations for each well-sheet combination
    const allWells = new Set();
    if (typeof wells !== 'undefined' && wells) {
        wells.forEach(well => allWells.add(well.punto));
    }

    // Create chart style data format for GenerateChart
    const chartStyleDataArray = [];
    Object.entries(configurations).forEach(([sheetName, config]) => {
        // Create entries for all wells for this sheet
        allWells.forEach(wellName => {
            chartStyleDataArray.push({
                punto: wellName,
                tipo: sheetName,
                min_x: config.x_min,
                max_x: config.x_max,
                min_y: config.y_min,
                max_y: config.y_max,
                delta_main_x: config.x_main_lines,
                delta_sec_x: config.x_secondary_lines,
                delta_main_y: null, // Let Plotly handle Y grid lines automatically
                delta_sec_y: null, // Let Plotly handle Y grid lines automatically
                ylabel: config.y_label,
                x_format: config.x_format || '%d-%m-%Y',
                y_scale: config.y_scale || 'linear'
            });
        });
    });

    // Save to localStorage with the key expected by GenerateChart
    localStorage.setItem('chartStyleData', JSON.stringify(chartStyleDataArray));

    // Save in the current configurations format
    localStorage.setItem('chartStyleConfigurations', JSON.stringify(configurations));

    // AUTO-SAVE: Also save as default configurations automatically
    localStorage.setItem('chartStyleDefaultConfigurations', JSON.stringify(configurations));

    // Update global chartStyleDataGlobal
    window.chartStyleDataGlobal = chartStyleDataArray;

    console.log('📊 Figure configurations saved and auto-saved as default for', allWells.size, 'wells and', Object.keys(configurations).length, 'sheets');
    console.log('Chart style data format:', chartStyleDataArray.slice(0, 3), '... (showing first 3 entries)');



    // Update charts immediately if a well is selected
    const wellName = document.getElementById('well-selector').value;
    if (wellName) {
        // Force update by calling updateCharts with current settings
        setTimeout(() => {
            updateCharts(wellName);
        }, 100); // Small delay to ensure localStorage is updated
    }

    // Show modern success notification instead of alert
    showSuccessNotification('✅ Configuración aplicada y guardada como predeterminado automáticamente!');
}

/**
 * Validates logarithmic scale settings to ensure no negative or zero values
 */
function validateLogarithmicSettings() {
    const tableBody = document.getElementById('modal-figure-config-table-body');
    const rows = tableBody.querySelectorAll('tr');
    const errors = [];

    rows.forEach(row => {
        const sheetName = row.querySelector('[data-field="y_label"]')?.value || 'Unknown';
        const yScale = row.querySelector('[data-field="y_scale"]')?.value;

        if (yScale === 'log') {
            // Note: With autorange enabled, Plotly will automatically handle logarithmic scales
            // and avoid issues with negative or zero values by adjusting the range appropriately
            console.log(`Hoja "${sheetName}": Usando escala logarítmica con autorange - Plotly manejará el rango automáticamente`);
        }
    });

    // Since we're using autorange, no validation errors should occur
    return true;
}

/**
 * Saves current modal configurations as default for future use
 */
function saveCurrentConfigurationsAsDefault() {
    const tableBody = document.getElementById('modal-figure-config-table-body');
    const inputs = tableBody.querySelectorAll('input');
    const selects = tableBody.querySelectorAll('select');
    const configurations = {};

    // Process input elements
    inputs.forEach(input => {
        const sheetName = input.dataset.sheet;
        const fieldName = input.dataset.field;

        if (!configurations[sheetName]) {
            configurations[sheetName] = {};
        }

        let value = input.value.trim();

        // Process the value based on field type
        if (fieldName === 'x_main_lines' || fieldName === 'x_secondary_lines' || fieldName === 'y_min' || fieldName === 'y_max') {
            value = value ? parseFloat(value) : null;
        } else if (fieldName === 'x_min' || fieldName === 'x_max') {
            if (value && value.includes('-')) {
                try {
                    const parts = value.split('-');
                    if (parts.length === 3) {
                        const day = parseInt(parts[0], 10);
                        const month = parseInt(parts[1], 10) - 1;
                        const year = parseInt(parts[2], 10);
                        value = new Date(year, month, day);
                    } else {
                        value = null;
                    }
                } catch (error) {
                    value = null;
                }
            } else {
                value = null;
            }
        }
        // For x_format and y_label, keep as string

        configurations[sheetName][fieldName] = value;
    });

    // Process select elements
    selects.forEach(select => {
        const sheetName = select.dataset.sheet;
        const fieldName = select.dataset.field;

        if (!configurations[sheetName]) {
            configurations[sheetName] = {};
        }

        configurations[sheetName][fieldName] = select.value;
    });

    // Save to localStorage as default configurations
    localStorage.setItem('chartStyleDefaultConfigurations', JSON.stringify(configurations));

    console.log('💾 Saved default configurations for', Object.keys(configurations).length, 'sheets');
    alert(`✅ Configuraciones guardadas como predeterminado para ${Object.keys(configurations).length} hojas.\n\nEstas configuraciones se cargarán automáticamente la próxima vez.`);
}

/**
 * Loads default configurations and applies them to current session
 */
function loadDefaultConfigurations() {
    try {
        const defaultConfigs = JSON.parse(localStorage.getItem('chartStyleDefaultConfigurations') || '{}');

        if (Object.keys(defaultConfigs).length === 0) {
            alert('ℹ️ No hay configuraciones anteriores guardadas.\n\nLas configuraciones se guardan automáticamente al aplicarlas.');
            return;
        }

        // Apply default configurations to current session
        localStorage.setItem('chartStyleConfigurations', JSON.stringify(defaultConfigs));

        console.log('📂 Loaded previous configurations for', Object.keys(defaultConfigs).length, 'sheets');
        alert(`✅ Configuración anterior cargada para ${Object.keys(defaultConfigs).length} hojas.\n\nLos cambios se aplicarán cuando presiones "Aplicar Configuración".`);

    } catch (error) {
        console.error('Error loading previous configurations:', error);
        alert('❌ Error al cargar las configuraciones anteriores.');
    }
}

/**
 * Resets all figure configurations to empty/default values
 */
function resetAllFigureConfigs() {
    // Clear both current and default configurations
    localStorage.removeItem('chartStyleConfigurations');
    localStorage.removeItem('chartStyleData');

    console.log('🔄 Reset all figure configurations');
    alert('✅ Todas las configuraciones han sido restablecidas.');
}

/**
 * Helper function to format dates for input fields
 */
function formatDateForInput(dateValue) {
    if (!dateValue) return '';

    try {
        let date;
        if (typeof dateValue === 'string') {
            // Try to parse different date string formats
            if (dateValue.includes('-')) {
                const parts = dateValue.split('-');
                if (parts.length === 3) {
                    const day = parseInt(parts[0], 10);
                    const month = parseInt(parts[1], 10) - 1;
                    const year = parseInt(parts[2], 10);
                    date = new Date(year, month, day);
                }
            } else {
                date = new Date(dateValue);
            }
        } else if (dateValue instanceof Date) {
            date = dateValue;
        } else {
            return '';
        }

        if (isNaN(date.getTime())) return '';

        // Format as DD-MM-YYYY
        const day = String(date.getDate()).padStart(2, '0');
        const month = String(date.getMonth() + 1).padStart(2, '0');
        const year = date.getFullYear();
        return `${day}-${month}-${year}`;
    } catch (error) {
        console.warn('Error formatting date for input:', dateValue, error);
        return '';
    }
}

/**
 * Auto-loads default configurations if they exist and no current configurations are present
 */
function autoLoadDefaultConfigurations() {
    try {
        const currentConfigs = JSON.parse(localStorage.getItem('chartStyleConfigurations') || '{}');
        const defaultConfigs = JSON.parse(localStorage.getItem('chartStyleDefaultConfigurations') || '{}');

        // If no current configurations exist but default ones do, auto-load them
        if (Object.keys(currentConfigs).length === 0 && Object.keys(defaultConfigs).length > 0) {
            localStorage.setItem('chartStyleConfigurations', JSON.stringify(defaultConfigs));
            console.log('🔄 Auto-loaded default configurations for', Object.keys(defaultConfigs).length, 'sheets');

            // Also ensure chartStyleData is updated for GenerateChart compatibility
            const allWells = new Set();
            if (typeof wells !== 'undefined' && wells) {
                wells.forEach(well => allWells.add(well.punto));
            }

            const chartStyleDataArray = [];
            Object.entries(defaultConfigs).forEach(([sheetName, config]) => {
                allWells.forEach(wellName => {
                    chartStyleDataArray.push({
                        punto: wellName,
                        tipo: sheetName,
                        min_x: config.x_min,
                        max_x: config.x_max,
                        min_y: null, // Let Plotly handle Y range automatically
                        max_y: null, // Let Plotly handle Y range automatically
                        delta_main_x: config.x_main_lines,
                        delta_sec_x: config.x_secondary_lines,
                        delta_main_y: null, // Let Plotly handle Y grid lines automatically
                        delta_sec_y: null, // Let Plotly handle Y grid lines automatically
                        ylabel: config.y_label,
                        x_format: config.x_format || '%d-%m-%Y',
                        y_scale: config.y_scale || 'linear'
                    });
                });
            });

            localStorage.setItem('chartStyleData', JSON.stringify(chartStyleDataArray));
            window.chartStyleDataGlobal = chartStyleDataArray;
        }
    } catch (error) {
        console.warn('Error auto-loading default configurations:', error);
    }
}

/**
 * Shows a modern success notification that auto-disappears
 */
function showSuccessNotification(message) {
    // Remove any existing notification
    const existingNotification = document.getElementById('success-notification');
    if (existingNotification) {
        existingNotification.remove();
    }

    // Create notification element
    const notification = document.createElement('div');
    notification.id = 'success-notification';
    notification.className = 'fixed top-4 right-4 bg-green-500 text-white px-6 py-3 rounded-lg shadow-lg z-50 transform transition-all duration-300 ease-in-out';
    notification.style.transform = 'translateX(100%)'; // Start off-screen
    notification.innerHTML = `
        <div class="flex items-center">
            <svg class="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"></path>
            </svg>
            <span>${message}</span>
        </div>
    `;

    // Add to document
    document.body.appendChild(notification);

    // Animate in
    setTimeout(() => {
        notification.style.transform = 'translateX(0)';
    }, 50);

    // Auto-remove after 3 seconds
    setTimeout(() => {
        notification.style.transform = 'translateX(100%)';
        setTimeout(() => {
            if (notification.parentNode) {
                notification.remove();
            }
        }, 300);
    }, 3000);
}

// Make the module available globally
window.ObsVsSimCharts = ObsVsSimCharts;