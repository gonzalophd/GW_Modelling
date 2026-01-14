/**
 * TabManager.js
 * Handles the tab selection and content switching
 */

// Define available tabs - Habilitacion will be added dynamically if data exists
const BASE_TABS = [
    { id: 'obs-vs-sim', label: 'ObsVsSim', module: 'ObsVsSimCharts' },
    { id: 'scatter-plot', label: 'Scatter Plot', module: 'ScatterPlotCharts' }
];

let TABS = [...BASE_TABS];

// Add Habilitacion tab if data exists - check this after DOM is loaded
let activeTab = 'obs-vs-sim'; // Default active tab
let mapController = null;
let tabContents = {}; // Store tab contents
let isInitialized = false;

// Global well selection management
let currentGlobalWell = null;
let wellSelectionListeners = new Set();

// Global well management functions
const GlobalWellManager = {
    // Set the current global well
    setCurrentWell: function(wellName) {
        if (currentGlobalWell !== wellName) {
            const previousWell = currentGlobalWell;
            currentGlobalWell = wellName;
            console.log(`🌐 [GlobalWellManager] Well changed from "${previousWell}" to "${wellName}"`);
            
            // Notify all registered listeners
            wellSelectionListeners.forEach(listener => {
                try {
                    listener(wellName, previousWell);
                } catch (error) {
                    console.error('❌ [GlobalWellManager] Error in well selection listener:', error);
                }
            });
        }
    },
    
    // Get the current global well
    getCurrentWell: function() {
        return currentGlobalWell;
    },
    
    // Register a listener for well selection changes
    addWellSelectionListener: function(listener) {
        wellSelectionListeners.add(listener);
        console.log(`📡 [GlobalWellManager] Registered well selection listener (total: ${wellSelectionListeners.size})`);
    },
    
    // Remove a listener
    removeWellSelectionListener: function(listener) {
        wellSelectionListeners.delete(listener);
        console.log(`📡 [GlobalWellManager] Removed well selection listener (total: ${wellSelectionListeners.size})`);
    },
    
    // Clear all listeners (useful for cleanup)
    clearAllListeners: function() {
        wellSelectionListeners.clear();
        console.log(`📡 [GlobalWellManager] Cleared all well selection listeners`);
    }
};

// Make GlobalWellManager globally available
window.GlobalWellManager = GlobalWellManager;

// Ensure DOM is fully loaded before initializing
function ensureReady(callback) {
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', callback);
    } else {
        // DOM is already loaded
        callback();
    }
}

ensureReady(() => {
    // Check for Habilitacion data only after DOM is ready
    if (typeof habilitacionData !== 'undefined' && habilitacionData && Object.keys(habilitacionData).length > 0) {
        TABS.push({ id: 'habilitacion', label: 'Habilitacion', module: 'HabilitacionCharts' });
    }
    
    // Initialize the map
    mapController = initializeMap(centerLat, centerLon, wells, tipoColors);
    
    // Initialize tabs
    initializeTabs();
    
    // Mark as initialized
    isInitialized = true;
    
    // Activate default tab with a small delay to ensure everything is properly set up
    setTimeout(() => {
        activateTab(activeTab);
    }, 100);
});

/**
 * Initializes the tab buttons
 */
function initializeTabs() {
    // Add enhanced modern styles for the tab system
    const styleElement = document.createElement('style');
    styleElement.textContent = `
        /* Enhanced modern tab styling */
        .tab-container-wrapper {
            background: linear-gradient(135deg, #f8fafc 0%, #e2e8f0 100%);
            border-radius: 12px 12px 0 0 !important;
            padding: 6px;
            box-shadow: 0 2px 10px rgba(0,0,0,0.1);
            border-bottom: none !important;
            margin-bottom: 0 !important;
        }
        
        .tab-button {
            padding: 8px 16px !important;
            margin: 0 4px;
            border: none !important;
            background: transparent;
            border-radius: 8px;
            font-weight: 600;
            font-size: 13px;
            cursor: pointer;
            transition: all 0.3s ease;
            color: #64748b;
            position: relative;
            display: flex;
            align-items: center;
            gap: 6px;
            border-bottom: none !important;
            white-space: nowrap;
        }
        
        .tab-button:hover {
            background: rgba(255,255,255,0.7) !important;
            color: #374151;
            transform: translateY(-1px);
            box-shadow: 0 4px 12px rgba(0,0,0,0.1);
            border-bottom: none !important;
        }
        
        .tab-button.active {
            background: linear-gradient(135deg, #3b82f6 0%, #1d4ed8 100%) !important;
            color: white !important;
            box-shadow: 0 4px 15px rgba(59, 130, 246, 0.3);
            border-bottom: none !important;
        }
        
        .tab-button.active:hover {
            background: linear-gradient(135deg, #2563eb 0%, #1e40af 100%) !important;
            transform: translateY(-1px);
        }
        
        #tab-content {
            background: white;
            border-radius: 0 0 12px 12px;
            box-shadow: 0 4px 20px rgba(0,0,0,0.1);
            overflow: hidden;
            min-height: calc(100vh - 120px);
            padding: 0;
        }
        
        /* Tab icons */
        .tab-icon {
            width: 18px;
            height: 18px;
            stroke-width: 2.5;
        }
        
        /* Responsive tabs - Hide text below 1440px */
        @media (max-width: 1439px) {
            .tab-button .tab-text {
                display: none;
            }
            
            .tab-button {
                padding: 6px 10px !important;
            }
        }
        
        @media (max-width: 768px) {
            .tab-button {
                padding: 8px 12px !important;
                font-size: 13px;
                margin: 0 2px;
            }
            
            .tab-icon {
                width: 20px;
                height: 20px;
            }
        }
    `;
    document.head.appendChild(styleElement);
    
    const tabContainer = document.getElementById('tab-container');
    
    if (!tabContainer) {
        console.error('❌ [TabManager] tab-container element not found!');
        return;
    }
    
    // Generate tab buttons dynamically based on available tabs
    let tabButtonsHTML = `
        <button class="tab-button" data-tab="obs-vs-sim">
            <svg class="tab-icon" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" d="M7 12l3-3 3 3 4-4M8 21l4-4 4 4M3 4h18M4 4h16v12a1 1 0 01-1 1H5a1 1 0 01-1-1V4z"></path>
            </svg>
            <span class="tab-text">Observado vs Simulado</span>
        </button>
        <button class="tab-button" data-tab="scatter-plot">
            <svg class="tab-icon" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 00-2-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v4"></path>
            </svg>
            <span class="tab-text">Gráfico de Dispersión</span>
        </button>
    `;
    
    // Add Habilitacion tab if data exists
    if (TABS.find(tab => tab.id === 'habilitacion')) {
        tabButtonsHTML += `
        <button class="tab-button" data-tab="habilitacion">
            <svg class="tab-icon" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" d="M19.428 15.428a2 2 0 00-1.022-.547l-2.387-.477a6 6 0 00-3.86.517l-.318.158a6 6 0 01-3.86.517L6.05 15.21a2 2 0 00-1.806.547M8 4h8l-1 1v5.172a2 2 0 00.586 1.414l5 5c1.26 1.26.367 3.414-1.415 3.414H4.828c-1.782 0-2.674-2.154-1.414-3.414l5-5A2 2 0 009 10.172V5L8 4z"></path>
            </svg>
            <span class="tab-text">Habilitación</span>
        </button>
        `;
    }
    
    tabContainer.innerHTML = tabButtonsHTML;
    
    // Add click handlers
    const buttons = tabContainer.querySelectorAll('.tab-button');
    buttons.forEach(button => {
        button.addEventListener('click', () => {
            const tabId = button.getAttribute('data-tab');
            activateTab(tabId);
        });
    });
    
    // Add help button handler
    const helpButton = document.getElementById('help-button');
    if (helpButton) {
        helpButton.addEventListener('click', () => {
            console.log('❓ [TabManager] Help button clicked');
            showHelpModal();
        });
    }
    
    console.log('🎯 [TabManager] Tabs initialized successfully');
}

/**
 * Activates the selected tab and loads its content
 * @param {string} tabId - The ID of the tab to activate
 */
function activateTab(tabId) {
    console.log(`🔄 [TabManager] Activating tab: ${tabId}`);
    
    // Ensure we're initialized
    if (!isInitialized) {
        console.warn('⚠️ [TabManager] Not yet initialized, deferring tab activation');
        setTimeout(() => activateTab(tabId), 100);
        return;
    }
    
    const previousTab = activeTab;
    // Update active tab state
    activeTab = tabId;
    
    // Update button states
    const buttons = document.querySelectorAll('.tab-button');
    buttons.forEach(button => {
        button.classList.remove('active');
        if (button.getAttribute('data-tab') === tabId) {
            button.classList.add('active');
        }
    });
    
    // Get tab content container using the correct ID from the Python HTML
    const contentContainer = document.getElementById('tab-content');
    
    if (!contentContainer) {
        console.error('❌ [TabManager] tab-content element not found!');
        return;
    }
    
    // Clear existing content immediately
    contentContainer.innerHTML = '';
    
    // Show loading state while content loads
    contentContainer.innerHTML = `
        <div class="flex items-center justify-center h-64">
            <div class="flex flex-col items-center space-y-4">
                <div class="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
                <p class="text-gray-600">Cargando contenido...</p>
            </div>
        </div>
    `;
    
    // Load the appropriate tab content with a small delay to ensure smooth UI
    setTimeout(() => {
        switch(tabId) {
            case 'obs-vs-sim':
                console.log(`📊 [TabManager] Loading ObsVsSimCharts`);
                if (typeof window.ObsVsSimCharts === 'function') {
                    contentContainer.innerHTML = ''; // Clear loading state
                    window.ObsVsSimCharts(contentContainer, mapController);
                    
                    // Restore well selection if there's a global well selected
                    setTimeout(() => {
                        if (currentGlobalWell) {
                            console.log(`🔄 [TabManager] Restoring well selection: ${currentGlobalWell}`);
                            const wellSelector = document.getElementById('well-selector');
                            if (wellSelector) {
                                wellSelector.value = currentGlobalWell;
                                wellSelector.dispatchEvent(new Event('change'));
                            }
                        }
                    }, 100);
                } else {
                    contentContainer.innerHTML = '<div class="p-8 text-center text-red-500">Error: ObsVsSimCharts module not found</div>';
                }
                break;
                
            case 'scatter-plot':
                console.log(`📈 [TabManager] Loading ScatterPlotCharts`);
                if (typeof window.ScatterPlotCharts === 'function') {
                    contentContainer.innerHTML = ''; // Clear loading state
                    window.ScatterPlotCharts(contentContainer, mapController);
                    
                    // Restore well selection if there's a global well selected
                    setTimeout(() => {
                        if (currentGlobalWell) {
                            console.log(`🔄 [TabManager] Restoring well selection: ${currentGlobalWell}`);
                            const wellSelector = document.getElementById('scatter-well-selector');
                            if (wellSelector) {
                                wellSelector.value = currentGlobalWell;
                                wellSelector.dispatchEvent(new Event('change'));
                            }
                        }
                    }, 100);
                } else {
                    contentContainer.innerHTML = '<div class="p-8 text-center text-red-500">Error: ScatterPlotCharts module not found</div>';
                }
                break;
                
            case 'habilitacion':
                console.log(`🏗️ [TabManager] Loading HabilitacionCharts`);
                // Call the initialization function with the content container
                if (typeof initializeHabilitacionTab === 'function') {
                    contentContainer.innerHTML = ''; // Clear loading state
                    initializeHabilitacionTab(contentContainer);
                    
                    // Restore well selection if there's a global well selected
                    setTimeout(() => {
                        if (currentGlobalWell) {
                            console.log(`🔄 [TabManager] Restoring habilitacion well selection: ${currentGlobalWell}`);
                            const wellSelector = document.getElementById('hab-well-select');
                            if (wellSelector) {
                                // Check if the well exists in the options
                                const wellOption = Array.from(wellSelector.options).find(option => option.value === currentGlobalWell);
                                if (wellOption) {
                                    wellSelector.value = currentGlobalWell;
                                    wellSelector.dispatchEvent(new Event('change'));
                                    console.log(`✅ [TabManager] Successfully restored habilitacion well: ${currentGlobalWell}`);
                                } else {
                                    console.log(`⚠️ [TabManager] Well ${currentGlobalWell} not available in habilitacion data`);
                                }
                            }
                        }
                    }, 200); // Increased delay to ensure habilitacion is fully initialized
                } else {
                    contentContainer.innerHTML = '<div class="p-8 text-center text-red-500">Error: HabilitacionCharts module not found</div>';
                }
                break;
                
            default:
                console.warn(`⚠️ [TabManager] Unknown tab: ${tabId}`);
                contentContainer.innerHTML = `
                    <div class="p-8 text-center text-gray-500">
                        <div class="space-y-3">
                            <svg class="w-16 h-16 mx-auto text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.732-.833-2.464 0L4.732 16.5c-.77.833.192 2.5 1.732 2.5z"></path>
                            </svg>
                            <div>
                                <p class="font-medium">Pestaña no encontrada</p>
                                <p class="text-sm">La pestaña "${tabId}" no está disponible</p>
                            </div>
                        </div>
                    </div>
                `;
        }
        
        console.log(`✅ [TabManager] Tab ${tabId} activated successfully (previous: ${previousTab})`);
    }, 50);
}

/**
 * Shows the comprehensive help modal
 */
function showHelpModal() {
    // Remove existing modal if present
    const existingModal = document.getElementById('help-modal');
    if (existingModal) {
        existingModal.remove();
    }
    
    // Create comprehensive help modal HTML
    const modalHTML = `
        <div id="help-modal" class="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50" style="z-index: 9999;">
            <div class="bg-white rounded-lg shadow-xl max-w-[95vw] w-11/12 max-h-[90vh] overflow-y-auto">
                <!-- Modal Header -->
                <div class="bg-gradient-to-r from-indigo-600 to-purple-700 text-white p-4 rounded-t-lg">
                    <div class="flex justify-between items-center">
                        <h2 class="text-2xl font-bold flex items-center">
                            <svg class="w-8 h-8 mr-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"></path>
                            </svg>
                            Guía del Visualizador MachiOnSteroids
                        </h2>
                        <button id="close-help-modal" class="text-white hover:text-gray-200 transition-colors duration-200">
                            <svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"></path>
                            </svg>
                        </button>
                    </div>
                    <p class="mt-2 text-indigo-100">Aprende a utilizar todas las funcionalidades del visualizador de datos hidrogeológicos</p>
                </div>
                
                <!-- Modal Content -->
                <div class="p-4">
                    <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                        
                                                 <!-- Section 1: Mapping Capabilities -->
                         <div class="bg-green-50 border border-green-200 rounded-lg p-4">
                             <h3 class="text-lg font-bold text-green-800 mb-3 flex items-center">
                                <svg class="w-6 h-6 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-1.447-.894L15 4m0 13V4m-6 3l6-3"></path>
                                </svg>
                                1. Funcionalidades del Mapa
                            </h3>
                            <ul class="space-y-3 text-sm text-gray-700">
                                <li class="flex items-start">
                                    <div class="w-2 h-2 bg-green-500 rounded-full mt-2 mr-3 flex-shrink-0"></div>
                                    <div>
                                        <strong>Control de Etiquetas:</strong> Activa/desactiva las etiquetas de los pozos para una vista más limpia del mapa
                                    </div>
                                </li>
                                <li class="flex items-start">
                                    <div class="w-2 h-2 bg-green-500 rounded-full mt-2 mr-3 flex-shrink-0"></div>
                                    <div>
                                        <strong>Visualización por Hoja:</strong> Filtra los puntos mostrados según la hoja de datos seleccionada (Niveles, Descensos, etc.)
                                    </div>
                                </li>
                                <li class="flex items-start">
                                    <div class="w-2 h-2 bg-green-500 rounded-full mt-2 mr-3 flex-shrink-0"></div>
                                    <div>
                                        <strong>Formas Geográficas:</strong> Carga y visualiza polígonos, líneas y puntos desde archivos shapefile con colores y grosores personalizables
                                    </div>
                                </li>
                                <li class="flex items-start">
                                    <div class="w-2 h-2 bg-green-500 rounded-full mt-2 mr-3 flex-shrink-0"></div>
                                    <div>
                                        <strong>Selección Directa:</strong> Haz clic en cualquier pozo del mapa para automáticamente cargar sus datos en el panel activo
                                    </div>
                                </li>
                                <li class="flex items-start">
                                    <div class="w-2 h-2 bg-green-500 rounded-full mt-2 mr-3 flex-shrink-0"></div>
                                    <div>
                                        <strong>Colores por Tipo:</strong> Los pozos se colorean automáticamente según su tipo (Piezómetro, Observación, etc.)
                                    </div>
                                </li>
                            </ul>
                        </div>

                                                 <!-- Section 2: Figure Style and Export -->
                         <div class="bg-blue-50 border border-blue-200 rounded-lg p-4">
                             <h3 class="text-lg font-bold text-blue-800 mb-3 flex items-center">
                                <svg class="w-6 h-6 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"></path>
                                </svg>
                                2. Configuración y Exportación
                            </h3>
                            <ul class="space-y-3 text-sm text-gray-700">
                                <li class="flex items-start">
                                    <div class="w-2 h-2 bg-blue-500 rounded-full mt-2 mr-3 flex-shrink-0"></div>
                                    <div>
                                        <strong>Estilo de Figuras:</strong> Personaliza los límites de ejes (xmin, xmax, ymin, ymax) desde el archivo de configuración
                                    </div>
                                </li>
                                <li class="flex items-start">
                                    <div class="w-2 h-2 bg-blue-500 rounded-full mt-2 mr-3 flex-shrink-0"></div>
                                    <div>
                                        <strong>Exportación Flexible:</strong> Exporta figuras individuales o selecciones múltiples en formatos PNG/SVG
                                    </div>
                                </li>
                                <li class="flex items-start">
                                    <div class="w-2 h-2 bg-blue-500 rounded-full mt-2 mr-3 flex-shrink-0"></div>
                                    <div>
                                        <strong>Marcadores Personalizables:</strong> Modifica el tamaño, color y estilo de los marcadores en los gráficos
                                    </div>
                                </li>
                                <li class="flex items-start">
                                    <div class="w-2 h-2 bg-blue-500 rounded-full mt-2 mr-3 flex-shrink-0"></div>
                                    <div>
                                        <strong>Configuración Avanzada:</strong> Ajusta colores, estilos de líneas y elementos visuales desde archivos Excel de configuración
                                    </div>
                                </li>
                                <li class="flex items-start">
                                    <div class="w-2 h-2 bg-blue-500 rounded-full mt-2 mr-3 flex-shrink-0"></div>
                                    <div>
                                        <strong>Vista Previa:</strong> Visualiza cambios en tiempo real antes de exportar
                                    </div>
                                </li>
                            </ul>
                        </div>

                                                 <!-- Section 3: Scatter Plot Features -->
                         <div class="bg-purple-50 border border-purple-200 rounded-lg p-4">
                             <h3 class="text-lg font-bold text-purple-800 mb-3 flex items-center">
                                <svg class="w-6 h-6 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 00-2-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v4"></path>
                                </svg>
                                3. Gráfico de Dispersión
                            </h3>
                            <ul class="space-y-3 text-sm text-gray-700">
                                <li class="flex items-start">
                                    <div class="w-2 h-2 bg-purple-500 rounded-full mt-2 mr-3 flex-shrink-0"></div>
                                    <div>
                                        <strong>Estadísticas Completas:</strong> Exporta CSV con nRMSE, RMSE, nMAE, MAE, Bias, NSE y PBIAS para cada pozo y grupo
                                    </div>
                                </li>
                                <li class="flex items-start">
                                    <div class="w-2 h-2 bg-purple-500 rounded-full mt-2 mr-3 flex-shrink-0"></div>
                                    <div>
                                        <strong>Visualización RMSE:</strong> Activa el modo RMSE para mostrar errores en el mapa mediante colores o tamaños de marcadores
                                    </div>
                                </li>
                                <li class="flex items-start">
                                    <div class="w-2 h-2 bg-purple-500 rounded-full mt-2 mr-3 flex-shrink-0"></div>
                                    <div>
                                        <strong>Análisis por Grupos:</strong> Visualiza y analiza datos separados por grupos automáticamente detectados
                                    </div>
                                </li>
                                <li class="flex items-start">
                                    <div class="w-2 h-2 bg-purple-500 rounded-full mt-2 mr-3 flex-shrink-0"></div>
                                    <div>
                                        <strong>Control de Visibilidad:</strong> Activa/desactiva grupos específicos en la leyenda para análisis focalizados
                                    </div>
                                </li>
                                <li class="flex items-start">
                                    <div class="w-2 h-2 bg-purple-500 rounded-full mt-2 mr-3 flex-shrink-0"></div>
                                    <div>
                                        <strong>Pesos Automáticos:</strong> Considera automáticamente los pesos de los datos si están disponibles en el archivo Excel
                                    </div>
                                </li>
                            </ul>
                        </div>

                                                 <!-- Section 4: Stratigraphic Charts -->
                         <div class="bg-orange-50 border border-orange-200 rounded-lg p-4">
                             <h3 class="text-lg font-bold text-orange-800 mb-3 flex items-center">
                                <svg class="w-6 h-6 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19.428 15.428a2 2 0 00-1.022-.547l-2.387-.477a6 6 0 00-3.86.517l-.318.158a6 6 0 01-3.86.517L6.05 15.21a2 2 0 00-1.806.547M8 4h8l-1 1v5.172a2 2 0 00.586 1.414l5 5c1.26 1.26.367 3.414-1.415 3.414H4.828c-1.782 0-2.674-2.154-1.414-3.414l5-5A2 2 0 009 10.172V5L8 4z"></path>
                                </svg>
                                4. Gráficos Estratigráficos
                            </h3>
                            <ul class="space-y-3 text-sm text-gray-700">
                                <li class="flex items-start">
                                    <div class="w-2 h-2 bg-orange-500 rounded-full mt-2 mr-3 flex-shrink-0"></div>
                                    <div>
                                        <strong>Visualización de Capas:</strong> Genera automáticamente gráficos estratigráficos basados en datos de habilitación
                                    </div>
                                </li>
                                <li class="flex items-start">
                                    <div class="w-2 h-2 bg-orange-500 rounded-full mt-2 mr-3 flex-shrink-0"></div>
                                    <div>
                                        <strong>Múltiples Hojas:</strong> Compara datos entre diferentes hojas de habilitación (Geo_Numerica vs datos reales)
                                    </div>
                                </li>
                                <li class="flex items-start">
                                    <div class="w-2 h-2 bg-orange-500 rounded-full mt-2 mr-3 flex-shrink-0"></div>
                                    <div>
                                        <strong>Nivel de Agua:</strong> Selecciona un punto en cualquier gráfico para visualizar automáticamente el nivel freático
                                    </div>
                                </li>
                                <li class="flex items-start">
                                    <div class="w-2 h-2 bg-orange-500 rounded-full mt-2 mr-3 flex-shrink-0"></div>
                                    <div>
                                        <strong>Líneas de Referencia:</strong> Muestra líneas de referencia dinámicas que se actualizan al hacer clic en otros gráficos
                                    </div>
                                </li>
                                <li class="flex items-start">
                                    <div class="w-2 h-2 bg-orange-500 rounded-full mt-2 mr-3 flex-shrink-0"></div>
                                    <div>
                                        <strong>Colores Personalizados:</strong> Los colores de las unidades hidrogeológicas se cargan automáticamente desde la configuración
                                    </div>
                                </li>
                            </ul>
                        </div>
                    </div>

                                         <!-- Quick Tips Section -->
                     <div class="mt-6 bg-gray-50 border border-gray-200 rounded-lg p-4">
                         <h3 class="text-lg font-bold text-gray-800 mb-3 flex items-center">
                            <svg class="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 10V3L4 14h7v7l9-11h-7z"></path>
                            </svg>
                            Consejos Rápidos
                        </h3>
                                                 <div class="grid grid-cols-1 md:grid-cols-4 gap-4 text-sm text-gray-700">
                            <div>
                                <h4 class="font-semibold text-gray-800 mb-2">🔄 Sincronización Global</h4>
                                <p>Seleccionar un pozo en cualquier pestaña actualiza automáticamente todas las demás vistas.</p>
                            </div>
                            <div>
                                <h4 class="font-semibold text-gray-800 mb-2">📊 Exportación de Datos</h4>
                                <p>Utiliza los botones de exportación para guardar gráficos y estadísticas en formatos estándar.</p>
                            </div>
                            <div>
                                <h4 class="font-semibold text-gray-800 mb-2">🎨 Personalización</h4>
                                <p>Modifica colores, estilos y límites desde los archivos Excel de configuración.</p>
                            </div>
                            <div>
                                <h4 class="font-semibold text-gray-800 mb-2">⚡ Rendimiento</h4>
                                <p>Para conjuntos de datos grandes, utiliza filtros por hoja para mejorar el rendimiento.</p>
                            </div>
                        </div>
                    </div>

                                                              <!-- Input Files Description Section -->
                     <div class="mt-4 bg-yellow-50 border border-yellow-200 rounded-lg p-4">
                         <h3 class="text-lg font-bold text-yellow-800 mb-3 flex items-center">
                             <svg class="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                 <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.98-.833-2.75 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z"></path>
                             </svg>
                             Descripción Inputs
                         </h3>
                         <ul class="space-y-2 text-sm text-gray-700">
                             <li>• <strong>PointData.csv:</strong> Coordenadas y metadata de pozos. Columnas requeridas: <em>punto, este, norte, tipo</em>. Columnas adicionales se mostrarán en el popup del mapa</li>
                             <li>• <strong>Observados.xlsx:</strong> Datos observados con columnas: <em>punto, fecha, valor, [grupo], [peso]</em></li>
                             <li>• <strong>Resultados.xlsx (opcional):</strong> Datos simulados con columnas: <em>punto, fecha, [sim_name]</em>. <strong>Las hojas deben tener el mismo nombre que en Observados.xlsx</strong></li>
                             <li>• <strong>Habilitacion.xlsx (opcional):</strong> Datos estratigráficos con 4 hojas opcionales: <em>Geo_Numerica, Geo_Real, Hab_Real, Estilo</em>. Columnas principales: <em>punto, UH, Inicio, Fin</em></li>
                             <li>• <strong>ChartStyle.csv (opcional):</strong> Configuración de estilos de gráficos. Columnas: <em>min_y, max_y, delta_main_x, delta_sec_x, delta_main_y, delta_sec_y</em></li>
                             <li>• <strong>AdditionalData.csv (opcional):</strong> Datos adicionales para anotaciones. Columnas: <em>tipo, punto, orientacion, valor, estilo, color, label</em></li>
                             <li>• <strong>Shapes/ (opcional):</strong> Archivos shapefile para elementos geográficos adicionales (.shp, .geojson)</li>
                         </ul>
                     </div>
                </div>

                                 <!-- Modal Footer -->
                 <div class="bg-gray-50 px-6 py-4 rounded-b-lg">
                     <div class="flex justify-between items-center">
                         <div class="text-sm text-gray-600">
                             <div>MachiOnSteroids v2.3 - Visualizador Hidrogeológico</div>
                             <div class="text-xs text-gray-500 mt-1">Creado por: <strong>Gonzalo Parada D.</strong></div>
                         </div>
                         <button id="close-help-modal-btn" class="bg-indigo-600 hover:bg-indigo-700 text-white px-6 py-2 rounded transition-colors duration-200">
                             Cerrar Guía
                         </button>
                     </div>
                 </div>
            </div>
        </div>
    `;
    
    // Add modal to body
    document.body.insertAdjacentHTML('beforeend', modalHTML);
    
    // Add event listeners for closing
    const modal = document.getElementById('help-modal');
    const closeBtn = document.getElementById('close-help-modal');
    const closeBtnFooter = document.getElementById('close-help-modal-btn');
    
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
    
    console.log('❓ [TabManager] Help modal displayed');
}

// Export functions for other modules to use
window.TabManager = {
    activateTab,
    getActiveTab: () => activeTab,
    getMapController: () => mapController,
    getTabContent: (tabId) => tabContents[tabId]
};