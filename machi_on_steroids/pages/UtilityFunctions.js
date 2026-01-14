/**
 * UtilityFunctions.js
 * Consolidated utility functions to reduce code redundancy across modules
 */

window.UtilityFunctions = (function() {
    'use strict';

    // Statistical calculations
    const Statistics = {
        /**
         * Calculate weighted root mean square error
         * @param {Array} observed - Array of observed values
         * @param {Array} simulated - Array of simulated values  
         * @param {Array} weights - Array of weights (optional)
         * @returns {number} RMSE value
         */
        calculateWeightedRMSE: function(observed, simulated, weights = null) {
            if (observed.length !== simulated.length) {
                console.warn('⚠️ Observed and simulated arrays have different lengths');
                return NaN;
            }

            let totalWeightedSquaredError = 0;
            let totalWeight = 0;
            let validPoints = 0;

            for (let i = 0; i < observed.length; i++) {
                const obs = parseFloat(observed[i]);
                const sim = parseFloat(simulated[i]);
                const weight = weights ? parseFloat(weights[i]) : 1;

                // Skip invalid data points or zero-weight points
                if (isNaN(obs) || isNaN(sim) || isNaN(weight) || weight <= 0) {
                    continue;
                }

                const error = obs - sim;
                totalWeightedSquaredError += weight * error * error;
                totalWeight += weight;
                validPoints++;
            }

            if (validPoints === 0 || totalWeight === 0) {
                return NaN;
            }

            return Math.sqrt(totalWeightedSquaredError / totalWeight);
        },

        /**
         * Calculate correlation coefficient
         * @param {Array} x - First dataset
         * @param {Array} y - Second dataset
         * @returns {number} Correlation coefficient
         */
        calculateCorrelation: function(x, y) {
            if (x.length !== y.length || x.length === 0) return NaN;

            const n = x.length;
            let sumX = 0, sumY = 0, sumXY = 0, sumX2 = 0, sumY2 = 0;

            for (let i = 0; i < n; i++) {
                const xi = parseFloat(x[i]);
                const yi = parseFloat(y[i]);
                
                if (isNaN(xi) || isNaN(yi)) continue;
                
                sumX += xi;
                sumY += yi;
                sumXY += xi * yi;
                sumX2 += xi * xi;
                sumY2 += yi * yi;
            }

            const numerator = n * sumXY - sumX * sumY;
            const denominator = Math.sqrt((n * sumX2 - sumX * sumX) * (n * sumY2 - sumY * sumY));

            return denominator === 0 ? 0 : numerator / denominator;
        },

        /**
         * Calculate mean absolute error
         * @param {Array} observed - Observed values
         * @param {Array} simulated - Simulated values
         * @returns {number} MAE value
         */
        calculateMAE: function(observed, simulated) {
            if (observed.length !== simulated.length || observed.length === 0) return NaN;

            let totalError = 0;
            let validPoints = 0;

            for (let i = 0; i < observed.length; i++) {
                const obs = parseFloat(observed[i]);
                const sim = parseFloat(simulated[i]);

                if (!isNaN(obs) && !isNaN(sim)) {
                    totalError += Math.abs(obs - sim);
                    validPoints++;
                }
            }

            return validPoints > 0 ? totalError / validPoints : NaN;
        },

        /**
         * Calculate Nash-Sutcliffe efficiency
         * @param {Array} observed - Observed values
         * @param {Array} simulated - Simulated values
         * @returns {number} NSE value
         */
        calculateNSE: function(observed, simulated) {
            if (observed.length !== simulated.length || observed.length === 0) return NaN;

            const validPairs = [];
            for (let i = 0; i < observed.length; i++) {
                const obs = parseFloat(observed[i]);
                const sim = parseFloat(simulated[i]);
                if (!isNaN(obs) && !isNaN(sim)) {
                    validPairs.push({ obs, sim });
                }
            }

            if (validPairs.length === 0) return NaN;

            const meanObs = validPairs.reduce((sum, pair) => sum + pair.obs, 0) / validPairs.length;
            const numerator = validPairs.reduce((sum, pair) => sum + Math.pow(pair.obs - pair.sim, 2), 0);
            const denominator = validPairs.reduce((sum, pair) => sum + Math.pow(pair.obs - meanObs, 2), 0);

            return denominator === 0 ? (numerator === 0 ? 1 : -Infinity) : 1 - (numerator / denominator);
        }
    };

    // DOM utility functions
    const DOM = {
        /**
         * Create a loading spinner element
         * @param {string} message - Loading message
         * @returns {HTMLElement} Loading element
         */
        createLoadingElement: function(message = 'Cargando...') {
            const loadingDiv = document.createElement('div');
            loadingDiv.className = 'flex items-center justify-center h-64';
            loadingDiv.innerHTML = `
                <div class="flex flex-col items-center space-y-4">
                    <div class="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
                    <p class="text-gray-600">${message}</p>
                </div>
            `;
            return loadingDiv;
        },

        /**
         * Create an error message element
         * @param {string} message - Error message
         * @returns {HTMLElement} Error element
         */
        createErrorElement: function(message) {
            const errorDiv = document.createElement('div');
            errorDiv.className = 'p-8 text-center text-red-500';
            errorDiv.textContent = `Error: ${message}`;
            return errorDiv;
        },

        /**
         * Safely get element by ID with error handling
         * @param {string} id - Element ID
         * @param {string} context - Context for error logging
         * @returns {HTMLElement|null} Element or null
         */
        safeGetElementById: function(id, context = '') {
            const element = document.getElementById(id);
            if (!element) {
                console.warn(`⚠️ [${context}] Element with ID "${id}" not found`);
            }
            return element;
        },

        /**
         * Clear element content and add loading state
         * @param {HTMLElement} element - Target element
         * @param {string} message - Loading message
         */
        setLoadingState: function(element, message = 'Cargando...') {
            if (element) {
                element.innerHTML = '';
                element.appendChild(this.createLoadingElement(message));
            }
        },

        /**
         * Debounce function calls
         * @param {Function} func - Function to debounce
         * @param {number} wait - Wait time in milliseconds
         * @returns {Function} Debounced function
         */
        debounce: function(func, wait) {
            let timeout;
            return function executedFunction(...args) {
                const later = () => {
                    clearTimeout(timeout);
                    func(...args);
                };
                clearTimeout(timeout);
                timeout = setTimeout(later, wait);
            };
        }
    };

    // Data processing utilities
    const DataProcessor = {
        /**
         * Filter wells by sheet
         * @param {Object} wellData - Well data object
         * @param {string} sheetName - Sheet name to filter by
         * @returns {Array} Filtered well names
         */
        filterWellsBySheet: function(wellData, sheetName) {
            if (!wellData || !sheetName) return [];
            
            return Object.keys(wellData).filter(wellName => {
                return wellData[wellName] && 
                       typeof wellData[wellName] === 'object' &&
                       Object.keys(wellData[wellName]).length > 0;
            });
        },

        /**
         * Validate and clean numeric array
         * @param {Array} array - Input array
         * @returns {Array} Cleaned numeric array
         */
        cleanNumericArray: function(array) {
            if (!Array.isArray(array)) return [];
            
            return array.map(val => {
                const num = parseFloat(val);
                return isNaN(num) ? null : num;
            }).filter(val => val !== null);
        },

        /**
         * Get available models from simulation data
         * @param {Object} simData - Simulation data
         * @returns {Array} Array of model names
         */
        getAvailableModels: function(simData) {
            const models = new Set();
            
            Object.values(simData || {}).forEach(sheetData => {
                Object.values(sheetData || {}).forEach(wellData => {
                    Object.keys(wellData || {}).forEach(key => {
                        if (key !== 'fecha') {
                            models.add(key);
                        }
                    });
                });
            });
            
            return Array.from(models).sort();
        },

        /**
         * Check if well has data in specific sheet
         * @param {string} wellName - Well name
         * @param {string} sheetName - Sheet name
         * @param {Object} dataSource - Data source object
         * @returns {boolean} True if well has data
         */
        wellHasDataInSheet: function(wellName, sheetName, dataSource) {
            return !!(dataSource && 
                     dataSource[sheetName] && 
                     dataSource[sheetName][wellName] && 
                     Object.keys(dataSource[sheetName][wellName]).length > 0);
        }
    };

    // Chart utilities
    const ChartUtils = {
        /**
         * Generate consistent color palette
         * @param {number} index - Color index
         * @returns {string} Color string
         */
        getChartColor: function(index) {
            const colors = [
                '#3b82f6', '#ef4444', '#10b981', '#f59e0b', '#8b5cf6',
                '#06b6d4', '#84cc16', '#f97316', '#ec4899', '#6366f1'
            ];
            return colors[index % colors.length];
        },

        /**
         * Create responsive chart layout
         * @param {Object} customLayout - Custom layout options
         * @returns {Object} Chart layout configuration
         */
        createResponsiveLayout: function(customLayout = {}) {
            return {
                ...customLayout,
                responsive: true,
                autosize: true,
                margin: { l: 50, r: 20, t: 40, b: 50 },
                font: { family: 'Inter, sans-serif', size: 12 },
                plot_bgcolor: 'rgba(0,0,0,0)',
                paper_bgcolor: 'rgba(0,0,0,0)',
                xaxis: {
                    gridcolor: '#e5e7eb',
                    zeroline: false,
                    ...customLayout.xaxis
                },
                yaxis: {
                    gridcolor: '#e5e7eb',
                    zeroline: false,
                    ...customLayout.yaxis
                }
            };
        },

        /**
         * Get responsive chart config
         * @returns {Object} Chart configuration
         */
        getResponsiveConfig: function() {
            return {
                responsive: true,
                displayModeBar: true,
                modeBarButtonsToRemove: ['pan2d', 'lasso2d', 'select2d'],
                displaylogo: false,
                toImageButtonOptions: {
                    format: 'png',
                    filename: 'chart',
                    height: 500,
                    width: 700,
                    scale: 2
                }
            };
        }
    };

    // Export all utility modules
    return {
        Statistics,
        DOM,
        DataProcessor,
        ChartUtils
    };
})(); 