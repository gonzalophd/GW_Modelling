// Store default chart settings globally
window.chartSettingsState = {
    chart: {
        width: 800,
        height: 400,
        axisFontSize: 12,
        showLegend: true,
        showTitle: false,
        defaultFontSize: 12,
        fontFamily: 'Segoe UI, Tahoma, Geneva, Verdana, sans-serif'
    },
    elements: {
        observed: {
            type: 'marker',
            marker: {
                size: 7,
                symbol: 'diamond',
                color: '#2c3e50',
                lineColor: '#34495e',
                lineWidth: 1
            },
            line: {
                width: 2.5,
                style: 'solid',
                color: '#2c3e50'
            }
        },
        simulation1: {
            type: 'line',
            marker: {
                size: 6,
                symbol: 'circle',
                color: '#e74c3c',
                lineColor: '#c0392b',
                lineWidth: 1
            },
            line: {
                width: 2.5,
                style: 'solid',
                color: '#e74c3c'
            }
        },
        simulation2: {
            type: 'line',
            marker: {
                size: 6,
                symbol: 'circle',
                color: '#3498db',
                lineColor: '#2980b9',
                lineWidth: 1
            },
            line: {
                width: 2.5,
                style: 'solid',
                color: '#3498db'
            }
        }
    }
};

function GenerateChart(containerId, point, key, obsData, simData, selectedModels, minDate, maxDate, additionalData = {}, chartSettings = {}, dateConfig = null) {
    // Try to load chart style settings if they exist
    let chartStyleSettings = null;
    try {
        const chartStyleData = localStorage.getItem('chartStyleData');
        if (chartStyleData) {
            const styleSettings = JSON.parse(chartStyleData);
            // Find matching settings for this point and tipo (key)
            chartStyleSettings = styleSettings.find(s => s.punto === point && s.tipo === key);

            if (chartStyleSettings) {
                console.log(`Found chart style settings for ${point} - ${key}:`, chartStyleSettings);
            }
        }
    } catch (error) {
        console.warn('Error loading chart style settings:', error);
    }

    // Log chart settings passed to the function
    console.log(`Chart settings for ${point} - ${key}:`, {
        containerId,
        chartSettings,
        hasMinY: chartSettings.min_y !== undefined,
        hasMaxY: chartSettings.max_y !== undefined,
        minY: chartSettings.min_y,
        maxY: chartSettings.max_y
    });

    if (typeof selectedModels === 'string') {
        selectedModels = selectedModels ? [selectedModels] : [];
    } else if (!Array.isArray(selectedModels)) {
        selectedModels = [];
    }
    selectedModels = selectedModels.filter(model => model && model !== "");

    const container = document.getElementById(containerId);
    if (!container) {
        console.error(`Container with ID "${containerId}" not found.`);
        return;
    }
    container.innerHTML = '';

    let messageElement = container.querySelector('.message') || createMessageElement(container);
    messageElement.style.display = 'none';

    let traces = [];
    const minDateObj = minDate ? new Date(minDate) : null;
    const maxDateObj = maxDate ? new Date(maxDate) : null;

    function createMessageElement(parent) {
        const msg = document.createElement('div');
        msg.className = 'message';
        msg.style.textAlign = 'center';
        msg.style.padding = '20px';
        msg.style.color = '#666';
        parent.appendChild(msg);
        return msg;
    }

    function processData(source, label, elementConfig, valueKey = null) {
        // Skip if the source is null/undefined
        if (!source) {
            console.log(`Skipping ${label} data processing - source is null/undefined`);
            return;
        }

        // Skip if key doesn't exist in source
        if (!(key in source)) {
            console.log(`Skipping ${label} data processing - key "${key}" not found in source`);
            return;
        }

        // Skip if point doesn't exist in source[key]
        if (!(point in source[key])) {
            console.log(`Skipping ${label} data processing - point "${point}" not found in source[key]`);
            return;
        }

        const entry = source[key][point];
        const values = valueKey ? entry[valueKey] : entry.valor;
        const dates = entry.fecha;

        if (!Array.isArray(values) || !Array.isArray(dates) || values.length === 0 || dates.length === 0) {
            console.log(`Skipping ${label} data processing - invalid data arrays`);
            return;
        }

        if (values.length !== dates.length) {
            console.log(`Skipping ${label} data processing - mismatched array lengths: values=${values.length}, dates=${dates.length}`);
            return;
        }

        // Modified date parsing to handle both date and datetime formats
        const dateObjects = dates.map(d => {
            // Check if the date string includes time (contains a space)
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

        // Use all data points for the chart
        const filteredDates = dateObjects;
        const filteredValues = values;

        // Determine the appropriate visualization mode based on data points
        const hasSinglePoint = filteredValues.length === 1;
        const shouldShowMarkers = hasSinglePoint || elementConfig.type === 'marker' || elementConfig.type === 'both';
        const shouldShowLines = !hasSinglePoint && (elementConfig.type === 'line' || elementConfig.type === 'both');

        console.log(`📊 [GenerateChart] Processing ${label} with ${filteredValues.length} points - Single point: ${hasSinglePoint}, Show markers: ${shouldShowMarkers}, Show lines: ${shouldShowLines}`);

        // Create trace based on element type and data availability
        if (shouldShowMarkers) {
            const markerTrace = {
                x: filteredDates,
                y: filteredValues,
                type: 'scatter',
                mode: 'markers',
                name: hasSinglePoint && elementConfig.type === 'line' ? 
                    (label === 'Observed' ? 'Observado (punto)' : `${label} (punto)`) :
                    (label === 'Observed' ? 'Observado' : label),
                marker: {
                    color: elementConfig.marker.color,
                    size: hasSinglePoint ? Math.max(elementConfig.marker.size + 3, 10) : elementConfig.marker.size, // Larger markers for single points
                    symbol: elementConfig.marker.symbol,
                    line: {
                        color: elementConfig.marker.lineColor,
                        width: hasSinglePoint ? Math.max(elementConfig.marker.lineWidth + 1, 2) : elementConfig.marker.lineWidth // Thicker border for single points
                    }
                }
            };
            traces.push(markerTrace);
        }

        if (shouldShowLines) {
            const lineTrace = {
                x: filteredDates,
                y: filteredValues,
                type: 'scatter',
                mode: 'lines',
                name: elementConfig.type === 'both' ?
                    (label === 'Observed' ? 'Observado (línea)' : `${label} (línea)`) :
                    (label === 'Observed' ? 'Observado' : label),
                line: {
                    color: elementConfig.line.color,
                    width: elementConfig.line.width,
                    dash: elementConfig.line.style
                }
            };
            traces.push(lineTrace);
        }
    }

    // Process observed data
    processData(obsData, `Observed`, chartSettings.elements?.observed || window.chartSettingsState.elements.observed);

    // Process simulation data
    selectedModels.forEach((modelName, index) => {
        const elementConfig = index === 0 ?
            (chartSettings.elements?.simulation1 || window.chartSettingsState.elements.simulation1) :
            (chartSettings.elements?.simulation2 || window.chartSettingsState.elements.simulation2);
        processData(simData, `Sim${index + 1}`, elementConfig, modelName);
    });

    // Check if we have any data to display
    const hasNoData = traces.length === 0;

    if (hasNoData) {
        messageElement.textContent = `No data available for ${key || 'selected parameter'}`;
        messageElement.style.display = 'block';
        if (container._fullLayout) Plotly.purge(containerId);
        return;
    }

    // Determine if this is an ObsVsSim chart or an export chart
    const isObsVsSimChart = containerId.startsWith('chart-');

    // Helper function to check if a value is valid for tickmode
    function isValidDelta(value) {
        return value !== undefined && value !== null && !isNaN(value) && value > 0;
    }

    // Get Y-axis label, with priority:
    // 1. chartStyleSettings.ylabel if it exists
    // 2. key as default
    const yAxisLabel = chartStyleSettings?.ylabel || key;

    // Determine Y-axis range: use chartStyleSettings if available, otherwise use autorange
    const useSheetYRange = chartStyleSettings && (chartStyleSettings.min_y !== null || chartStyleSettings.max_y !== null);
    const yAxisRange = useSheetYRange ? [chartStyleSettings.min_y, chartStyleSettings.max_y] : undefined;
    const yAxisAutorange = !useSheetYRange;

    const layout = {
        margin: { t: 2, r: 60, l: 50, b: 10 }, // Minimized margins to reduce white space
        autosize: true, // Enable autosize for better container fitting
        height: isObsVsSimChart ? 150 : Math.max(Math.min(container.offsetHeight || 450, 450), 300), // Increased height for better visibility
        width: container.offsetWidth || 800, // Use full container width
        modebar: {
            orientation: 'v',
            bgcolor: 'rgba(255,255,255,0.9)',
            color: '#333',
            activecolor: '#1f77b4'
        },
        title: chartSettings.chart?.showTitle ? {
            text: point,
            font: {
                family: 'Segoe UI, Tahoma, Geneva, Verdana, sans-serif',
                size: 14,
                color: '#2c3e50',
                weight: 'bold'
            },
            x: 0.5,
            y: 0.99, // Moved title even closer to top
            xanchor: 'center',
            yanchor: 'top'
        } : undefined,
        xaxis: {
            type: 'date',
            showgrid: true,
            showline: true,
            linecolor: '#34495e',
            linewidth: 0.8,
            gridcolor: '#ecf0f1',
            gridwidth: 1,
            tickmode: (chartStyleSettings && isValidDelta(chartStyleSettings.delta_main_x)) ? 'linear' : 'auto',
            dtick: isValidDelta(chartStyleSettings?.delta_main_x) ? chartStyleSettings.delta_main_x * 24 * 60 * 60 * 1000 : undefined, // Convert days to milliseconds
            minor: {
                showgrid: true,
                gridcolor: '#f8f9fa',
                gridwidth: 0.5,
                ticklen: 3,
                nticks: isValidDelta(chartStyleSettings?.delta_sec_x) ? Math.floor(chartStyleSettings.delta_main_x / chartStyleSettings.delta_sec_x) : 4
            },
            ticks: 'outside',
            ticklen: 4,
            tickwidth: 0.8,
            tickcolor: '#34495e',
            tickfont: { 
                family: 'Segoe UI, Tahoma, Geneva, Verdana, sans-serif',
                size: chartSettings.chart?.defaultFontSize || 12,
                color: '#2c3e50'
            },
            title: {
                text: '',
                font: { 
                    family: 'Segoe UI, Tahoma, Geneva, Verdana, sans-serif',
                    size: (chartSettings.chart?.defaultFontSize || 12) + 1, 
                    color: '#2c3e50',
                    weight: 'bold'
                },
                standoff: 2
            },
            automargin: true,
            range: chartStyleSettings ?
                [chartStyleSettings.min_x, chartStyleSettings.max_x] :
                [minDateObj || undefined, maxDateObj || undefined],
            tickformat: (chartStyleSettings?.x_format) || dateConfig?.tickFormat || '%d-%m-%Y',
            hoverformat: dateConfig?.hoverFormat || '%d-%m-%Y %H:%M:%S',
            mirror: true,
            zeroline: false
        },
        yaxis: {
            title: {
                text: yAxisLabel,
                font: { 
                    family: 'Segoe UI, Tahoma, Geneva, Verdana, sans-serif',
                    size: (chartSettings.chart?.defaultFontSize || 12) + 1, 
                    color: '#2c3e50',
                    weight: 'bold'
                },
                standoff: 8
            },
            showgrid: true,
            showline: true,
            linecolor: '#34495e',
            linewidth: 0.8,
            gridcolor: '#ecf0f1',
            gridwidth: 1,
            ticks: 'outside',
            ticklen: 4,
            tickwidth: 0.8,
            tickcolor: '#34495e',
            tickfont: { 
                family: 'Segoe UI, Tahoma, Geneva, Verdana, sans-serif',
                size: chartSettings.chart?.defaultFontSize || 12,
                color: '#2c3e50'
            },
            automargin: true,
            autorange: yAxisAutorange, // Use global settings or auto
            range: yAxisRange, // Apply global Y range if specified
            fixedrange: false,
            type: (chartStyleSettings?.y_scale === 'log') ? 'log' : 'linear',
            tickformat: (chartStyleSettings?.y_scale === 'scientific') ? '.2e' : undefined,
            mirror: true,
            zeroline: false,
            side: 'left'
        },
        yaxis2: {
            title: {
                text: `${yAxisLabel} (Profundidad)`,
                font: { 
                    family: 'Segoe UI, Tahoma, Geneva, Verdana, sans-serif',
                    size: (chartSettings.chart?.defaultFontSize || 12) + 1, 
                    color: '#8b5a2b',
                    weight: 'bold'
                },
                standoff: 8
            },
            showgrid: false, // Don't show grid for second axis to avoid confusion
            showline: true,
            linecolor: '#8b5a2b',
            linewidth: 0.8,
            ticks: 'outside',
            ticklen: 4,
            tickwidth: 0.8,
            tickcolor: '#8b5a2b',
            tickfont: { 
                family: 'Segoe UI, Tahoma, Geneva, Verdana, sans-serif',
                size: chartSettings.chart?.defaultFontSize || 12,
                color: '#8b5a2b'
            },
            automargin: true,
            autorange: 'reversed', // Depth increases downward
            fixedrange: false,
            type: 'linear',
            mirror: false,
            zeroline: false,
            side: 'right',
            overlaying: 'y',
            anchor: 'x'
        },
        showlegend: isObsVsSimChart ? false : (chartSettings.chart?.showLegend !== false), // Hide legend for ObsVsSimCharts to avoid repetition
        legend: chartSettings.chart?.showLegend !== false ? {
            orientation: "h",
            x: 0.5,
            y: -0.05, // Positioned even closer to minimize bottom margin
            xanchor: 'center',
            yanchor: 'top',
            font: { 
                family: 'Segoe UI, Tahoma, Geneva, Verdana, sans-serif',
                size: (chartSettings.chart?.defaultFontSize || 12) - 1, 
                color: '#2c3e50'
            },
            bgcolor: 'rgba(255,255,255,0)',
            borderwidth: 0,
            traceorder: 'normal'
        } : {},
        plot_bgcolor: '#fefefe',
        paper_bgcolor: 'white',
        hovermode: 'closest',
        hoverlabel: {
            bgcolor: 'rgba(255,255,255,0.95)',
            bordercolor: '#34495e',
            borderwidth: 1,
            font: { 
                family: 'Segoe UI, Tahoma, Geneva, Verdana, sans-serif',
                size: chartSettings.chart?.defaultFontSize || 12, 
                color: '#2c3e50'
            },
            align: 'left'
        },
        shapes: [],
        annotations: []
    };

    // Add additional lines (annotations)
    const annotations = additionalData?.[key]?.[point] || null;
    if (annotations) {
        for (let i = 0; i < annotations.orientacion.length; i++) {
            const orient = annotations.orientacion[i];
            let value = annotations.valor[i];
            const style = annotations.estilo[i] || "dot";
            const color = annotations.color[i] || "black";
            const label = annotations.label[i] || "";

            const isDate = typeof value === 'string' && value.includes("-");
            if (isDate) value = new Date(value);

            // Create a trace for the line instead of a shape
            const lineTrace = {
                x: orient === "v" ? [value, value] : [minDateObj, maxDateObj],
                y: orient === "h" ? [value, value] : [null, null], // Let Plotly determine range for vertical lines
                type: 'scatter',
                mode: 'lines',
                line: {
                    color: color || '#95a5a6',
                    width: 2.5,
                    dash: style || 'dash'
                },
                name: label || `Reference Line ${i + 1}`,
                hoverinfo: 'name',
                hoverlabel: {
                    bgcolor: 'rgba(255,255,255,0.95)',
                    bordercolor: color || '#95a5a6',
                    borderwidth: 1,
                    font: { 
                        family: 'Segoe UI, Tahoma, Geneva, Verdana, sans-serif',
                        size: chartSettings.chart?.defaultFontSize || 12, 
                        color: '#2c3e50'
                    }
                },
                showlegend: Boolean(label) // Only show in legend if it has a label
            };

            traces.push(lineTrace);
        }
    }

    const config = {
        displaylogo: false,
        responsive: true,
        autosizable: true, // Allow automatic resizing
        modeBarButtonsToRemove: ['lasso2d', 'select2d','toggleSpikelines', "hoverClosestCartesian", "hoverCompareCartesian"],
        scrollZoom: true,
        displayModeBar: true,
        toImageButtonOptions: {
            format: 'png',
            filename: `${key}_${point}_chart_`,
            height: chartSettings.chart?.height || 400,
            width: chartSettings.chart?.width || 800,
            scale: 2
        }
    };

    // For ObsVsSim charts, make them responsive to container size
    if (isObsVsSimChart) {
        config.autosizable = true;
        config.responsive = true;
    }

    // Clear any existing plot before creating a new one
    if (container._fullLayout) {
        Plotly.purge(containerId);
    }

    // Log final configuration before plotting
    console.log(`Final y-axis configuration for ${point} - ${key}:`, {
        autorange: layout.yaxis.autorange,
        type: layout.yaxis.type,
        fixedrange: layout.yaxis.fixedrange,
        containerSize: { width: container.offsetWidth, height: container.offsetHeight }
    });

    Plotly.newPlot(containerId, traces, layout, config).then(() => {
        // Ensure the chart fits within its container after plotting
        if (container.offsetHeight > 0 && container.offsetWidth > 0) {
            Plotly.Plots.resize(containerId);
        }
    });
}

// Add function to load chart style settings
async function loadChartStyleSettings() {
    try {
        const response = await fetch('ChartStyle.csv');
        if (!response.ok) {
            console.warn('ChartStyle.csv not found');
            return;
        }

        const text = await response.text();
        console.log('Raw CSV content:', text);

        const rows = text.split('\n');
        if (rows.length <= 1) {
            console.warn('ChartStyle.csv has insufficient data (only header or empty)');
            return;
        }

        const headers = rows[0].split(',').map(h => h.trim());

        const settings = rows.slice(1)
            .filter(row => row.trim())
            .map(row => {
                const values = row.split(',').map(v => v.trim());
                const setting = {};
                headers.forEach((header, index) => {
                    if (index >= values.length) return; // Skip if the row doesn't have enough values

                    setting[header] = values[index];

                    // Convert numeric values
                    if (['delta_main_x', 'delta_sec_x', 'delta_main_y', 'delta_sec_y']
                        .includes(header)) {
                        // Ensure we have a valid number and not an empty string
                        if (values[index] && values[index].trim() !== '') {
                            const parsed = parseFloat(values[index]);
                            if (!isNaN(parsed)) {
                                setting[header] = parsed;
                            } else {
                                console.warn(`Invalid number for ${header}: ${values[index]}`);
                                setting[header] = undefined; // Set to undefined instead of a NaN value
                            }
                        } else {
                            // Handle empty strings by setting property to undefined
                            setting[header] = undefined;
                        }
                    }
                    // Keep ylabel as string (no conversion needed)

                    // Convert date strings to Date objects for x-axis limits
                    if (header === 'min_x' || header === 'max_x') {
                        if (values[index] && values[index].includes('-')) {
                            try {
                                // Parse the date properly (DD-MM-YYYY format)
                                const parts = values[index].split('-');
                                if (parts.length === 3) {
                                    const day = parseInt(parts[0], 10);
                                    const month = parseInt(parts[1], 10) - 1; // JavaScript months are 0-indexed
                                    const year = parseInt(parts[2], 10);

                                    if (!isNaN(day) && !isNaN(month) && !isNaN(year)) {
                                        setting[header] = new Date(year, month, day);
                                        console.log(`Parsed ${header} date: ${values[index]} → ${setting[header]}`);
                                    } else {
                                        console.warn(`Invalid date components for ${header}: ${values[index]}`);
                                    }
                                } else {
                                    console.warn(`Invalid date format for ${header}: ${values[index]}, not enough parts`);
                                }
                            } catch (error) {
                                console.warn(`Error parsing date for ${header}: ${values[index]}`, error);
                            }
                        } else {
                            console.warn(`Invalid or missing date format for ${header}: ${values[index]}`);
                        }
                    }
                });

                // Check that punto and tipo are filled
                if (!setting.punto || !setting.tipo) {
                    console.warn(`Skipping row with missing punto or tipo: ${row}`);
                    return null;
                }

                return setting;
            })
            .filter(Boolean); // Remove null entries

        console.log('Parsed chart style settings:', settings);

        if (settings.length === 0) {
            console.warn('No valid settings could be parsed from ChartStyle.csv');
            return;
        }

        // Store in localStorage for use by GenerateChart
        localStorage.setItem('chartStyleData', JSON.stringify(settings));

        // Also store in global variable for direct access
        window.chartStyleDataGlobal = settings;

        return settings;
    } catch (error) {
        console.error('Error loading chart style settings:', error);
        return null;
    }
}

// Immediately invoke the load function when the script loads
(async function() {
    try {
        // Define a function to manage chart style settings
        function initializeChartStyleSettings() {
            // First try to use the chartStyleData provided by Python
            if (typeof chartStyleData !== 'undefined' && Array.isArray(chartStyleData) && chartStyleData.length > 0) {
                console.log('Using chart style settings from Python:', chartStyleData.length, 'entries');

                // Process the data to ensure dates are properly converted
                const processedSettings = chartStyleData.map(setting => {
                    // Clone the setting
                    const processed = {...setting};

                    // Validate delta values - set to undefined if not valid numbers
                    ['delta_main_x', 'delta_sec_x', 'delta_main_y', 'delta_sec_y'].forEach(key => {
                        if (key in processed) {
                            if (processed[key] === null || processed[key] === '' || isNaN(processed[key])) {
                                processed[key] = undefined;
                            }
                        }
                    });

                    // Convert min_x and max_x strings to Date objects if needed
                    if (typeof processed.min_x === 'string' && processed.min_x.includes('-')) {
                        const parts = processed.min_x.split('-');
                        if (parts.length === 3) {
                            const day = parseInt(parts[0], 10);
                            const month = parseInt(parts[1], 10) - 1; // JavaScript months are 0-indexed
                            const year = parseInt(parts[2], 10);
                            processed.min_x = new Date(year, month, day);
                        }
                    }

                    if (typeof processed.max_x === 'string' && processed.max_x.includes('-')) {
                        const parts = processed.max_x.split('-');
                        if (parts.length === 3) {
                            const day = parseInt(parts[0], 10);
                            const month = parseInt(parts[1], 10) - 1; // JavaScript months are 0-indexed
                            const year = parseInt(parts[2], 10);
                            processed.max_x = new Date(year, month, day);
                        }
                    }

                    return processed;
                });

                // Store the settings
                localStorage.setItem('chartStyleData', JSON.stringify(processedSettings));
                window.chartStyleDataGlobal = processedSettings;
                return processedSettings;
            }

            // Check if we already have settings in localStorage as fallback
            const existingSettings = localStorage.getItem('chartStyleData');
            if (existingSettings) {
                try {
                    const settings = JSON.parse(existingSettings);
                    console.log('Using existing chart style settings from localStorage:', settings.length, 'entries');
                    window.chartStyleDataGlobal = settings;
                    return settings;
                } catch (error) {
                    console.warn('Error parsing existing chart style settings:', error);
                }
            }

            // If nothing in localStorage or parsing failed, return empty array
            const emptySettings = [];
            localStorage.setItem('chartStyleData', JSON.stringify(emptySettings));
            window.chartStyleDataGlobal = emptySettings;
            return emptySettings;
        }

        // Add a global function to allow adding chart style settings programmatically
        window.addChartStyleSetting = function(punto, tipo, minY, maxY, minX, maxX, deltaMainX, deltaSecX, deltaMainY, deltaSecY) {
            try {
                // Parse dates if provided as strings
                const parsedMinX = typeof minX === 'string' ? parseChartStyleDate(minX) : minX;
                const parsedMaxX = typeof maxX === 'string' ? parseChartStyleDate(maxX) : maxX;

                const setting = {
                    punto,
                    tipo,
                    min_y: parseFloat(minY),
                    max_y: parseFloat(maxY),
                    min_x: parsedMinX,
                    max_x: parsedMaxX,
                    delta_main_x: parseFloat(deltaMainX),
                    delta_sec_x: parseFloat(deltaSecX),
                    delta_main_y: parseFloat(deltaMainY),
                    delta_sec_y: parseFloat(deltaSecY)
                };

                // Get current settings
                let settings = [];
                try {
                    const data = localStorage.getItem('chartStyleData');
                    if (data) settings = JSON.parse(data);
                } catch (e) {
                    console.warn('Error reading existing settings:', e);
                }

                // Remove any existing setting for this punto/tipo
                settings = settings.filter(s => !(s.punto === punto && s.tipo === tipo));

                // Add the new setting
                settings.push(setting);

                // Save back to localStorage
                localStorage.setItem('chartStyleData', JSON.stringify(settings));

                // Update global
                window.chartStyleDataGlobal = settings;

                console.log(`Added chart style setting for ${punto}/${tipo}:`, setting);
                return true;
            } catch (error) {
                console.error('Error adding chart style setting:', error);
                return false;
            }
        };

        // Helper to parse chart style dates
        function parseChartStyleDate(dateStr) {
            if (!dateStr) return null;

            try {
                // Try to parse DD-MM-YYYY format
                if (dateStr.includes('-')) {
                    const parts = dateStr.split('-');
                    if (parts.length === 3) {
                        const day = parseInt(parts[0], 10);
                        const month = parseInt(parts[1], 10) - 1; // JavaScript months are 0-indexed
                        const year = parseInt(parts[2], 10);

                        if (!isNaN(day) && !isNaN(month) && !isNaN(year)) {
                            return new Date(year, month, day);
                        }
                    }
                }

                // Try as a direct Date object
                return new Date(dateStr);
            } catch (error) {
                console.warn(`Invalid date format: ${dateStr}`, error);
                return null;
            }
        }

        // Initialize the chart style settings
        const settings = initializeChartStyleSettings();

        // Try loading from CSV file as a fallback, but don't worry if it fails due to CORS
        try {
            const fileSettings = await loadChartStyleSettings();
            if (fileSettings && fileSettings.length > 0) {
                // Only use if we didn't already have settings from Python
                if (typeof chartStyleData === 'undefined' || !Array.isArray(chartStyleData) || chartStyleData.length === 0) {
                    console.log('External CSV file settings loaded:', fileSettings.length, 'entries');
                    localStorage.setItem('chartStyleData', JSON.stringify(fileSettings));
                    window.chartStyleDataGlobal = fileSettings;
                }
            }
        } catch (error) {
            console.warn('Failed to load external CSV file:', error);
        }
    } catch (error) {
        console.error('Failed to initialize chart style settings:', error);
    }
})();