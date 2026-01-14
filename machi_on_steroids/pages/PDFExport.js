// PDFExport.js - Handle PDF export functionality

class PDFExporter {
    constructor() {
        this.isExporting = false;
        this.modal = null;
        this.wellSelectionMode = 'obsvsim'; // 'obsvsim' or 'manual'
        this.init();
    }

    init() {
        const exportButton = document.getElementById('export-pdf-button');
        if (exportButton) {
            exportButton.addEventListener('click', () => this.openModal());
        }
        this.initModal();
    }

    initModal() {
        this.modal = document.getElementById('pdf-export-modal');
        if (!this.modal) return;

        const closeBtn = document.getElementById('close-pdf-modal');
        const cancelBtn = document.getElementById('cancel-pdf-export');
        
        closeBtn?.addEventListener('click', () => this.closeModal());
        cancelBtn?.addEventListener('click', () => this.closeModal());
        
        this.modal.addEventListener('click', (e) => {
            if (e.target === this.modal) this.closeModal();
        });

        const form = document.getElementById('pdf-export-form');
        form?.addEventListener('submit', (e) => {
            e.preventDefault();
            this.handleFormSubmit();
        });

        const sheetSelect = document.getElementById('pdf-sheet-select');
        sheetSelect?.addEventListener('change', () => {
            this.updateModelOptions();
            this.updateWellOptions();
        });

        // Set up well selection tabs
        const useObsVsSimButton = document.getElementById('use-obsvsim-wells');
        const manualSelectionButton = document.getElementById('manual-well-selection');
        
        useObsVsSimButton?.addEventListener('click', () => this.switchToObsVsSimWells());
        manualSelectionButton?.addEventListener('click', () => this.switchToManualWells());

        // Set up sheet selection buttons
        const selectAllSheetsButton = document.getElementById('select-all-sheets');
        const selectNoneSheetsButton = document.getElementById('select-none-sheets');
        
        selectAllSheetsButton?.addEventListener('click', () => this.selectAllSheets());
        selectNoneSheetsButton?.addEventListener('click', () => this.selectNoneSheets());

        // Set up well selection buttons
        const selectAllWellsButton = document.getElementById('select-all-wells');
        const selectNoneWellsButton = document.getElementById('select-none-wells');
        
        selectAllWellsButton?.addEventListener('click', () => this.selectAllWells());
        selectNoneWellsButton?.addEventListener('click', () => this.selectNoneWells());
    }

    openModal() {
        console.log('📄 Opening PDF export modal');
        this.populateSheets();
        this.updateModelOptions();
        this.updateWellOptions();
        this.updateSelectedWellsList();
        
        // Debug: Check if dropdowns exist
        setTimeout(() => {
            const model1 = document.getElementById('pdf-model-1');
            const model2 = document.getElementById('pdf-model-2');
            console.log('📄 Dropdown elements after modal open:');
            console.log('pdf-model-1:', model1 ? 'EXISTS' : 'NOT FOUND');
            console.log('pdf-model-2:', model2 ? 'EXISTS' : 'NOT FOUND');
            if (model1) console.log('Model 1 style:', window.getComputedStyle(model1).display);
            if (model2) console.log('Model 2 style:', window.getComputedStyle(model2).display);
        }, 100);
        
        if (this.modal) {
            this.modal.classList.remove('hidden');
            this.modal.style.display = 'block';
            this.modal.style.zIndex = '999999';
            this.modal.style.position = 'fixed';
            this.modal.style.top = '0';
            this.modal.style.left = '0';
            this.modal.style.width = '100vw';
            this.modal.style.height = '100vh';
            document.body.style.overflow = 'hidden'; // Prevent scrolling
        }
    }

    closeModal() {
        if (this.modal) {
            this.modal.classList.add('hidden');
            this.modal.style.display = 'none';
            document.body.style.overflow = ''; // Restore scrolling
        }
    }

    populateSheets() {
        const sheetsContainer = document.getElementById('pdf-sheets-checklist');
        if (!sheetsContainer) return;

        sheetsContainer.innerHTML = '';

        if (typeof obsData !== 'undefined' && obsData) {
            const currentSheet = this.getCurrentActiveSheet();
            
            Object.keys(obsData).forEach(sheetName => {
                const checkboxDiv = document.createElement('div');
                checkboxDiv.className = 'flex items-center';
                
                const checkbox = document.createElement('input');
                checkbox.type = 'checkbox';
                checkbox.id = `pdf-sheet-${sheetName}`;
                checkbox.value = sheetName;
                checkbox.className = 'rounded border-gray-300 text-blue-600 focus:ring-blue-500 mr-2';
                
                // Auto-select current sheet
                if (sheetName === currentSheet) {
                    checkbox.checked = true;
                }
                
                // Add change listener to update models when sheets change
                checkbox.addEventListener('change', () => {
                    this.updateModelOptions();
                    if (this.wellSelectionMode === 'manual') {
                        this.updateWellOptions();
                    }
                });
                
                const label = document.createElement('label');
                label.htmlFor = `pdf-sheet-${sheetName}`;
                label.className = 'text-sm text-gray-700 cursor-pointer';
                label.textContent = sheetName;
                
                checkboxDiv.appendChild(checkbox);
                checkboxDiv.appendChild(label);
                sheetsContainer.appendChild(checkboxDiv);
            });
        }

        this.updateModelOptions();
    }

    getCurrentActiveSheet() {
        const obsTab = document.querySelector('.tab-button[data-tab="obs-vs-sim"]');
        const scatterTab = document.querySelector('.tab-button[data-tab="scatter-plot"]');
        
        if (obsTab?.classList.contains('active')) {
            const sheetSelect = document.querySelector('#obs-sheet-select');
            return sheetSelect?.value;
        } else if (scatterTab?.classList.contains('active')) {
            const sheetSelect = document.querySelector('#scatter-sheet-select');
            return sheetSelect?.value;
        }
        
        return null;
    }

    updateModelOptions() {
        console.log('📄 Updating model options...');
        const model1Select = document.getElementById('pdf-model-1');
        
        console.log('📄 Model select found:', !!model1Select);
        if (!model1Select) {
            console.log('📄 Model select element not found!');
            return;
        }

        // Clear existing options
        model1Select.innerHTML = '<option value="">Seleccionar modelo...</option>';

        const selectedSheets = this.getSelectedSheets();
        if (selectedSheets.length === 0) return;

        // Get available models from all selected sheets
        let availableModels = [];
        
        selectedSheets.forEach(sheet => {
            if (typeof simData !== 'undefined' && simData && simData[sheet]) {
                Object.keys(simData[sheet]).forEach(well => {
                    if (simData[sheet][well] && typeof simData[sheet][well] === 'object') {
                        Object.keys(simData[sheet][well]).forEach(model => {
                            if (!availableModels.includes(model)) {
                                availableModels.push(model);
                            }
                        });
                    }
                });
            }
        });

        // If no models found in simData, try simVersions
        if (availableModels.length === 0 && typeof simVersions !== 'undefined' && simVersions) {
            availableModels = [...simVersions];
            console.log('📄 Using simVersions as fallback for models:', availableModels);
        }

        if (availableModels.length === 0) {
            console.log('📄 No models available for selected sheets');
            return;
        }

        this.populateDropdownsWithModels(model1Select, availableModels);
    }

    populateDropdownsWithModels(model1Select, models) {
        const currentModel = this.getCurrentActiveModel();
        console.log('📄 Current active model:', currentModel);
        console.log('📄 Populating dropdown with models:', models);
        
        // Clear and populate dropdown
        model1Select.innerHTML = '<option value="">Seleccionar modelo...</option>';
        
        models.forEach(model => {
            console.log('📄 Adding model:', model);
            const option1 = document.createElement('option');
            option1.value = model;
            option1.textContent = model;
            if (model === currentModel) {
                option1.selected = true;
                console.log('📄 Pre-selected model:', model);
            }
            model1Select.appendChild(option1);
        });
        
        // If no current model but models available, select the first one
        if (!currentModel && models.length > 0) {
            model1Select.value = models[0];
            console.log('📄 Auto-selected first model:', models[0]);
        }
    }

    getCurrentActiveModel() {
        const obsTab = document.querySelector('.tab-button[data-tab="obs-vs-sim"]');
        const scatterTab = document.querySelector('.tab-button[data-tab="scatter-plot"]');
        
        if (obsTab?.classList.contains('active')) {
            const modelSelect = document.querySelector('#obs-model-select');
            return modelSelect?.value;
        } else if (scatterTab?.classList.contains('active')) {
            const modelSelect = document.querySelector('#scatter-model-select');
            return modelSelect?.value;
        }
        
        return null;
    }

    updateSelectedWellsList() {
        const wellsList = document.getElementById('selected-wells-list');
        if (!wellsList) return;

        const selectedWells = this.getSelectedWells();
        
        if (!selectedWells || selectedWells.length === 0) {
            wellsList.innerHTML = '<span class="text-gray-500 italic">No hay pozos seleccionados en "Observado vs Simulado"</span>';
            return;
        }

        wellsList.innerHTML = selectedWells.map(well => 
            `<span class="inline-block bg-blue-100 text-blue-800 text-xs px-2 py-1 rounded mr-1 mb-1">${well}</span>`
        ).join('');
    }

    getSelectedWells() {
        if (this.wellSelectionMode === 'manual') {
            // Get wells from manual selection checkboxes
            const checkboxes = document.querySelectorAll('#pdf-wells-checklist input[type="checkbox"]:checked');
            if (checkboxes.length > 0) {
                return Array.from(checkboxes).map(cb => cb.value);
            }
            return [];
        } else {
            // Try to get wells from ObsVsSimCharts selection (default behavior)
            if (typeof getSelectedWellsForExport === 'function') {
                const obsVsSimWells = getSelectedWellsForExport();
                if (obsVsSimWells && obsVsSimWells.length > 0) {
                    return obsVsSimWells;
                }
            }
            
            // Fallback: Try to get wells from checkboxes directly
            const checkboxes = document.querySelectorAll('#wells-checklist input[type="checkbox"]:checked');
            if (checkboxes.length > 0) {
                return Array.from(checkboxes).map(cb => cb.value);
            }
            
            // Last fallback: Try map selection (original behavior)
            if (typeof selectedWells !== 'undefined' && selectedWells && selectedWells.size > 0) {
                return Array.from(selectedWells);
            }
            
            if (window.selectedWells && window.selectedWells.size > 0) {
                return Array.from(window.selectedWells);
            }
            
            return [];
        }
    }

    switchToObsVsSimWells() {
        // Update tab appearance
        const useObsVsSimButton = document.getElementById('use-obsvsim-wells');
        const manualSelectionButton = document.getElementById('manual-well-selection');
        const obsVsSimSection = document.getElementById('obsvsim-wells-section');
        const manualSection = document.getElementById('manual-wells-section');

        useObsVsSimButton?.classList.add('border-blue-500', 'text-blue-600', 'bg-blue-50');
        useObsVsSimButton?.classList.remove('text-gray-500');
        manualSelectionButton?.classList.remove('border-blue-500', 'text-blue-600', 'bg-blue-50');
        manualSelectionButton?.classList.add('text-gray-500');

        obsVsSimSection?.classList.remove('hidden');
        manualSection?.classList.add('hidden');

        this.wellSelectionMode = 'obsvsim';
        this.updateSelectedWellsList();
    }

    switchToManualWells() {
        // Update tab appearance
        const useObsVsSimButton = document.getElementById('use-obsvsim-wells');
        const manualSelectionButton = document.getElementById('manual-well-selection');
        const obsVsSimSection = document.getElementById('obsvsim-wells-section');
        const manualSection = document.getElementById('manual-wells-section');

        manualSelectionButton?.classList.add('border-blue-500', 'text-blue-600', 'bg-blue-50');
        manualSelectionButton?.classList.remove('text-gray-500');
        useObsVsSimButton?.classList.remove('border-blue-500', 'text-blue-600', 'bg-blue-50');
        useObsVsSimButton?.classList.add('text-gray-500');

        manualSection?.classList.remove('hidden');
        obsVsSimSection?.classList.add('hidden');

        this.wellSelectionMode = 'manual';
        this.updateWellOptions();
        console.log('📄 Switched to manual well selection');
    }

    updateWellOptions() {
        const wellsChecklistContainer = document.getElementById('pdf-wells-checklist');
        
        if (!wellsChecklistContainer) return;

        wellsChecklistContainer.innerHTML = '';

        // Get selected sheets
        const selectedSheets = this.getSelectedSheets();
        if (selectedSheets.length === 0) {
            console.log('📄 No sheets selected for manual well options');
            return;
        }

        // Get available wells from all selected sheets
        let availableWells = [];
        
        selectedSheets.forEach(sheet => {
            if (typeof obsData !== 'undefined' && obsData && obsData[sheet]) {
                Object.keys(obsData[sheet]).forEach(well => {
                    if (!availableWells.includes(well)) {
                        availableWells.push(well);
                    }
                });
            }
            
            if (typeof simData !== 'undefined' && simData && simData[sheet]) {
                Object.keys(simData[sheet]).forEach(well => {
                    if (!availableWells.includes(well)) {
                        availableWells.push(well);
                    }
                });
            }
        });

        // Sort wells alphabetically
        availableWells.sort();

        // Create checkboxes for each well
        availableWells.forEach(well => {
            const checkboxDiv = document.createElement('div');
            checkboxDiv.className = 'flex items-center';
            
            const checkbox = document.createElement('input');
            checkbox.type = 'checkbox';
            checkbox.id = `pdf-well-${well}`;
            checkbox.value = well;
            checkbox.className = 'rounded border-gray-300 text-blue-600 focus:ring-blue-500 mr-2';
            
            const label = document.createElement('label');
            label.htmlFor = `pdf-well-${well}`;
            label.className = 'text-sm text-gray-700 cursor-pointer';
            label.textContent = well;
            
            checkboxDiv.appendChild(checkbox);
            checkboxDiv.appendChild(label);
            wellsChecklistContainer.appendChild(checkboxDiv);
        });

        console.log(`📄 Populated ${availableWells.length} wells for manual selection from ${selectedSheets.length} sheets`);
    }

    selectAllSheets() {
        const checkboxes = document.querySelectorAll('#pdf-sheets-checklist input[type="checkbox"]');
        checkboxes.forEach(cb => cb.checked = true);
        this.updateModelOptions();
        if (this.wellSelectionMode === 'manual') {
            this.updateWellOptions();
        }
    }

    selectNoneSheets() {
        const checkboxes = document.querySelectorAll('#pdf-sheets-checklist input[type="checkbox"]');
        checkboxes.forEach(cb => cb.checked = false);
        this.updateModelOptions();
        if (this.wellSelectionMode === 'manual') {
            this.updateWellOptions();
        }
    }

    selectAllWells() {
        const checkboxes = document.querySelectorAll('#pdf-wells-checklist input[type="checkbox"]');
        checkboxes.forEach(cb => cb.checked = true);
    }

    selectNoneWells() {
        const checkboxes = document.querySelectorAll('#pdf-wells-checklist input[type="checkbox"]');
        checkboxes.forEach(cb => cb.checked = false);
    }

    getSelectedSheets() {
        const checkboxes = document.querySelectorAll('#pdf-sheets-checklist input[type="checkbox"]:checked');
        return Array.from(checkboxes).map(cb => cb.value);
    }

    async handleFormSubmit() {
        if (this.isExporting) return;

        try {
            const formData = this.getFormData();
            
            if (!this.validateFormData(formData)) return;

            console.log('📄 Starting PDF generation with data:', formData);

            this.setExportingState(true);
            await this.generatePDF(formData);

        } catch (error) {
            console.error('📄 Error during PDF export:', error);
            this.showError(`Error al generar PDF: ${error.message}`);
        } finally {
            this.setExportingState(false);
        }
    }

    getFormData() {
        const model1Select = document.getElementById('pdf-model-1');
        const selectedWells = this.getSelectedWells();
        const selectedSheets = this.getSelectedSheets();
        
        const models = [];
        if (model1Select?.value) models.push(model1Select.value);
        
        return {
            sheets: selectedSheets,
            models: models,
            wells: selectedWells,
            options: {
                includeScatterPlots: document.getElementById('include-scatter-plots')?.checked || false,
                includeTimeSeries: document.getElementById('include-time-series')?.checked || false,
                includeStatistics: document.getElementById('include-statistics')?.checked || false
            }
        };
    }

    validateFormData(data) {
        if (!data.sheets || data.sheets.length === 0) {
            this.showError('Selecciona al menos una hoja de datos');
            return false;
        }

        if (!data.models || data.models.length === 0) {
            this.showError('Selecciona al menos un modelo');  
            return false;
        }

        if (!data.wells || data.wells.length === 0) {
            this.showError('Selecciona pozos en la pestaña "Observado vs Simulado"');
            return false;
        }

        return true;
    }

    async generatePDF(data) {
        try {
            const { jsPDF } = window.jspdf;
            const pdf = new jsPDF();
            
            this.updateProgress(5, 'Creando página de título...');
            
            // Title page
            pdf.setFontSize(20);
            pdf.setFont('helvetica', 'bold');
            pdf.text('Reporte de Análisis de Pozos', 105, 30, { align: 'center' });
            
            pdf.setFontSize(14);
            pdf.setFont('helvetica', 'normal');
            pdf.text(`Hojas: ${data.sheets.join(', ')}`, 105, 50, { align: 'center' });
            pdf.text(`Modelo: ${data.models.join(', ')}`, 105, 65, { align: 'center' });
            pdf.text(`Pozos: ${data.wells.length} seleccionados`, 105, 80, { align: 'center' });
            
            pdf.setFontSize(10);
            pdf.text(`Generado: ${new Date().toLocaleString()}`, 105, 95, { align: 'center' });

            this.updateProgress(15, 'Generando tabla de estadísticas...');
            
            // Statistics summary for all sheets
            if (data.options.includeStatistics) {
                pdf.addPage();
                this.addStatisticsTable(pdf, data);
            }

            this.updateProgress(25, 'Procesando hojas y pozos...');

            // Calculate total operations for progress
            const totalOperations = data.sheets.length * data.wells.length * data.models.length;
            let currentOperation = 0;

            // Process each sheet
            for (const sheet of data.sheets) {
                this.updateProgress(30 + (currentOperation / totalOperations) * 60, `Procesando hoja: ${sheet}...`);
                
                // Add sheet separator page
                pdf.addPage();
                pdf.setFontSize(18);
                pdf.setFont('helvetica', 'bold');
                pdf.text(`Hoja: ${sheet}`, 105, 30, { align: 'center' });
                
                let currentY = 50;
                let needNewPage = false;
                
                // Process each well and model with optimized page usage
                for (const well of data.wells) {
                    for (const model of data.models) {
                        currentOperation++;
                        const progressPercent = 30 + (currentOperation / totalOperations) * 60;
                        this.updateProgress(progressPercent, `Generando gráficos: ${well} - ${model}...`);
                        
                        // Check if we need a new page (estimate 75 units per well report)
                        if (needNewPage || currentY + 75 > 280) {
                            pdf.addPage();
                            currentY = 20;
                            needNewPage = false;
                        }
                        
                        currentY = await this.addWellReport(pdf, sheet, well, model, data.options, currentY);
                        
                        // Check if we're near the bottom of the page
                        if (currentY > 245) {
                            needNewPage = true;
                        }
                        
                        // Small delay to prevent UI freezing
                        if (currentOperation % 5 === 0) {
                            await new Promise(resolve => setTimeout(resolve, 10));
                        }
                    }
                }
            }

            this.updateProgress(95, 'Finalizando PDF...');

            const filename = `Report_${data.sheets.join('_')}_${data.models.join('_')}_${new Date().toISOString().slice(0, 19).replace(/[:-]/g, '')}.pdf`;
            
            this.updateProgress(100, 'Guardando archivo...');
            
            pdf.save(filename);

            this.showSuccess(`PDF generado exitosamente: ${filename}`);
            this.closeModal();
        } catch (error) {
            console.error('Error generating PDF:', error);
            this.showError(`Error generando PDF: ${error.message}`);
            throw error;
        }
    }

    addStatisticsTable(pdf, data) {
        pdf.setFontSize(16);
        pdf.setFont('helvetica', 'bold');
        pdf.text('Resumen Estadístico', 105, 20, { align: 'center' });
        
        const stats = this.calculateAllStatistics(data);
        
        let yPos = 40;
        const colWidth = 18;  // Reduced width to fit more columns
        const startX = 5;     // Moved table left slightly
        const tableWidth = 190;  // Increased table width
        
        const headers = ['Hoja', 'Pozo', 'R²', 'RMSE', 'nRMSE%', 'MAE', 'nMAE%', 'BIAS', 'NSE', 'PBIAS%', 'N° Puntos'];
        
        // Draw header background
        pdf.setFillColor(60, 141, 188); // Blue header
        pdf.rect(startX, yPos - 5, tableWidth, 12, 'F');
        
        // Header text
        pdf.setFontSize(8);  // Reduced font size for headers
        pdf.setFont('helvetica', 'bold');
        pdf.setTextColor(255, 255, 255); // White text
        
        headers.forEach((header, i) => {
            const xPos = startX + 2 + (i * colWidth);
            pdf.text(header, xPos, yPos + 2);
        });
        
        yPos += 12;
        pdf.setTextColor(0, 0, 0); // Black text for data
        pdf.setFont('helvetica', 'normal');
        pdf.setFontSize(7);  // Reduced font size for data to fit more columns
        
        stats.forEach((stat, index) => {
            if (yPos > 270) {
                pdf.addPage();
                yPos = 20;
                
                // Redraw header on new page
                pdf.setFillColor(60, 141, 188);
                pdf.rect(startX, yPos - 5, tableWidth, 12, 'F');
                pdf.setTextColor(255, 255, 255);
                pdf.setFont('helvetica', 'bold');
                pdf.setFontSize(8);  // Reduced font size for headers
                headers.forEach((header, i) => {
                    const xPos = startX + 2 + (i * colWidth);
                    pdf.text(header, xPos, yPos + 2);
                });
                yPos += 12;
                pdf.setTextColor(0, 0, 0);
                pdf.setFont('helvetica', 'normal');
                pdf.setFontSize(7);  // Reduced font size for data
            }
            
            // Alternating row colors
            if (index % 2 === 0) {
                pdf.setFillColor(248, 249, 250); // Light gray
                pdf.rect(startX, yPos - 4, tableWidth, 10, 'F');
            }
            
            const row = [
                stat.sheet,
                stat.well,
                stat.r2.toFixed(3),
                stat.rmse.toFixed(2),
                stat.nrmse.toFixed(1),
                stat.mae.toFixed(2),
                stat.nmae.toFixed(1),
                stat.bias.toFixed(2),
                stat.nse.toFixed(3),
                stat.pbias.toFixed(1),
                stat.points.toString()
            ];
            
            row.forEach((cell, i) => {
                const xPos = startX + 2 + (i * colWidth);
                pdf.text(cell, xPos, yPos + 2);
            });
            
            // Draw row border
            pdf.setDrawColor(200, 200, 200);
            pdf.setLineWidth(0.1);
            pdf.line(startX, yPos + 6, startX + tableWidth, yPos + 6);
            
            yPos += 10;
        });
        
        // Draw table border
        pdf.setDrawColor(60, 141, 188);
        pdf.setLineWidth(0.5);
        pdf.rect(startX, 35, tableWidth, yPos - 35);
    }

    async addWellReport(pdf, sheet, well, model, options, startY = 20) {
        let yPos = startY;
        const leftMargin = 10;
        const rightMargin = 105;
        const chartWidth = 85;  // Smaller charts for better fit
        const chartHeight = 60;
        
        pdf.setFontSize(12);
        pdf.setFont('helvetica', 'bold');
        pdf.text(`${well}`, leftMargin, yPos);
        
        yPos += 10; // Reduced spacing since no stats

        let chartsAdded = 0;
        
        // Generate and add charts side by side
        if (options.includeScatterPlots) {
            const scatterChart = await this.generateScatterPlot(sheet, well, model);
            if (scatterChart) {
                pdf.addImage(scatterChart, 'PNG', leftMargin, yPos, chartWidth, chartHeight);
                chartsAdded++;
            }
        }

        if (options.includeTimeSeries) {
            const timeSeriesChart = await this.generateTimeSeries(sheet, well, model);
            if (timeSeriesChart) {
                const xPos = chartsAdded > 0 ? rightMargin : leftMargin;
                pdf.addImage(timeSeriesChart, 'PNG', xPos, yPos, chartWidth, chartHeight);
                chartsAdded++;
            }
        }

        // Return the next Y position (accounting for charts)
        return chartsAdded > 0 ? yPos + chartHeight + 10 : yPos + 5;
    }

    calculateAllStatistics(data) {
        const stats = [];
        
        data.sheets.forEach(sheet => {
            data.wells.forEach(well => {
                data.models.forEach(model => {
                    const stat = this.calculateWellStatistics(sheet, well, model);
                    if (stat) {
                        stats.push({
                            sheet,
                            well,
                            model,
                            ...stat
                        });
                    }
                });
            });
        });
        
        return stats;
    }

    calculateWellStatistics(sheet, well, model) {
        const scatterInfo = this.getScatterPlotData(sheet, well, model);
        if (!scatterInfo) return null;
        
        return this.calculateStatistics(scatterInfo.observed, scatterInfo.simulated);
    }

    getScatterPlotData(sheet, well, model) {
        if (!scatterData || !scatterData[sheet] || !scatterData[sheet][well]) {
            return null;
        }

        const wellData = scatterData[sheet][well];
        if (!wellData.simulated || !wellData.simulated[model]) {
            return null;
        }

        // Extract observed and simulated values from the wellData structure
        const observed = [];
        const simulated = [];
        
        for (let i = 0; i < wellData.dates.length; i++) {
            const obsValue = wellData.observed[i];
            const simValue = wellData.simulated[model][i];
            
            if (obsValue !== null && simValue !== null && 
                !isNaN(obsValue) && !isNaN(simValue)) {
                observed.push(obsValue);
                simulated.push(simValue);
            }
        }

        return { observed, simulated };
    }

    calculateStatistics(observed, simulated) {
        if (!observed || !simulated || observed.length === 0 || simulated.length === 0) {
            return { r2: 0, rmse: 0, mae: 0, nrmse: 0, nmae: 0, bias: 0, nse: 0, pbias: 0, points: 0 };
        }

        const n = Math.min(observed.length, simulated.length);
        let sumSqDiff = 0;
        let sumAbsDiff = 0;
        let sumObs = 0;
        let sumSim = 0;
        let sumObsSq = 0;
        let sumSimSq = 0;
        let sumObsSim = 0;
        let validPoints = 0;

        for (let i = 0; i < n; i++) {
            const obs = observed[i];
            const sim = simulated[i];
            
            if (!isNaN(obs) && !isNaN(sim)) {
                const diff = obs - sim;
                sumSqDiff += diff * diff;
                sumAbsDiff += Math.abs(diff);
                sumObs += obs;
                sumSim += sim;
                sumObsSq += obs * obs;
                sumSimSq += sim * sim;
                sumObsSim += obs * sim;
                validPoints++;
            }
        }

        if (validPoints === 0) {
            return { r2: 0, rmse: 0, mae: 0, nrmse: 0, nmae: 0, bias: 0, nse: 0, pbias: 0, points: 0 };
        }

        // Use utility functions for statistical calculations
        const rmse = UtilityFunctions.Statistics.calculateWeightedRMSE(observed, simulated);
        const mae = UtilityFunctions.Statistics.calculateMAE(observed, simulated);
        const r = UtilityFunctions.Statistics.calculateCorrelation(observed, simulated);
        const r2 = r * r;
        
        const meanObs = sumObs / validPoints;
        const meanSim = sumSim / validPoints;

        // Calculate normalized metrics
        const obsRange = Math.max(...observed.filter(v => !isNaN(v))) - Math.min(...observed.filter(v => !isNaN(v)));
        const nrmse = obsRange > 0 ? (rmse / obsRange) * 100 : 0;
        const nmae = obsRange > 0 ? (mae / obsRange) * 100 : 0;

        // Calculate bias (mean error)
        const bias = meanSim - meanObs;

        // Calculate Nash-Sutcliffe Efficiency (NSE) using utility function
        const nse = UtilityFunctions.Statistics.calculateNSE(observed, simulated);

        // Calculate Percent Bias (PBIAS)
        const pbias = meanObs !== 0 ? ((meanSim - meanObs) / meanObs) * 100 : 0;

        return { r2, rmse, mae, nrmse, nmae, bias, nse, pbias, points: validPoints };
    }

    async generateScatterPlot(sheet, well, model) {
        try {
            console.log(`📊 Generating scatter plot for ${well} - ${model}`);
            
            // Check if we have the required data in scatterData
            if (!scatterData || !scatterData[sheet] || !scatterData[sheet][well]) {
                console.log(`📊 No scatter data available for ${well} in sheet ${sheet}`);
                return null;
            }

            const wellData = scatterData[sheet][well];
            if (!wellData.simulated || !wellData.simulated[model]) {
                console.log(`📊 No simulation data for model ${model} in well ${well}`);
                return null;
            }

            // Create a temporary div to generate the chart
            const tempDiv = document.createElement('div');
            tempDiv.id = `temp-scatter-${Date.now()}`;
            tempDiv.style.width = '350px';
            tempDiv.style.height = '350px';
            tempDiv.style.position = 'absolute';
            tempDiv.style.left = '-9999px';
            document.body.appendChild(tempDiv);

            // Get the data points using the same method as ScatterPlotCharts
            const obsValues = [];
            const simValues = [];
            
            for (let i = 0; i < wellData.dates.length; i++) {
                const simValue = wellData.simulated[model][i];
                const obsValue = wellData.observed[i];
                
                if (simValue !== null && obsValue !== null && 
                    !isNaN(simValue) && !isNaN(obsValue)) {
                    obsValues.push(obsValue);
                    simValues.push(simValue);
                }
            }

            if (obsValues.length === 0) {
                document.body.removeChild(tempDiv);
                return null;
            }

            // Create scatter plot using Plotly
            const trace = {
                x: obsValues,
                y: simValues,
                mode: 'markers',
                type: 'scatter',
                marker: {
                    color: '#1f77b4',
                    size: 5,
                    opacity: 0.8,
                    line: {
                        color: '#1565c0',
                        width: 0.5
                    }
                },
                name: 'Data Points',
                showlegend: false
            };

            // Add 1:1 line
            const allValues = [...obsValues, ...simValues];
            const minVal = Math.min(...allValues);
            const maxVal = Math.max(...allValues);
            
            const oneToOneLine = {
                x: [minVal, maxVal],
                y: [minVal, maxVal],
                mode: 'lines',
                type: 'scatter',
                line: {
                    color: '#666666',
                    dash: 'dash',
                    width: 1.5
                },
                name: '1:1 Line',
                showlegend: false,
                hoverinfo: 'skip'
            };

            const layout = {
                xaxis: {
                    title: {
                        text: 'Observado',
                        font: { 
                            family: 'Segoe UI, Tahoma, Geneva, Verdana, sans-serif', 
                            size: 13, 
                            color: '#2c3e50',
                            weight: 'bold'
                        },
                        standoff: 8
                    },
                    showgrid: true,
                    gridcolor: '#ecf0f1',
                    gridwidth: 1,
                    showline: true,
                    linecolor: '#34495e',
                    linewidth: 0.8,
                    ticks: 'outside',
                    ticklen: 4,
                    tickwidth: 0.8,
                    tickcolor: '#34495e',
                    tickfont: { 
                        family: 'Segoe UI, Tahoma, Geneva, Verdana, sans-serif', 
                        size: 12, 
                        color: '#2c3e50' 
                    },
                    mirror: true,
                    zeroline: false
                },
                yaxis: {
                    title: {
                        text: 'Simulado',
                        font: { 
                            family: 'Segoe UI, Tahoma, Geneva, Verdana, sans-serif', 
                            size: 13, 
                            color: '#2c3e50',
                            weight: 'bold'
                        },
                        standoff: 8
                    },
                    showgrid: true,
                    gridcolor: '#ecf0f1',
                    gridwidth: 1,
                    showline: true,
                    linecolor: '#34495e',
                    linewidth: 0.8,
                    ticks: 'outside',
                    ticklen: 4,
                    tickwidth: 0.8,
                    tickcolor: '#34495e',
                    tickfont: { 
                        family: 'Segoe UI, Tahoma, Geneva, Verdana, sans-serif', 
                        size: 12, 
                        color: '#2c3e50' 
                    },
                    mirror: true,
                    zeroline: false
                },
                showlegend: false,
                width: 350,
                height: 350,
                margin: { l: 60, r: 60, t: 20, b: 60 },
                paper_bgcolor: 'white',
                plot_bgcolor: '#fefefe'
            };

            // Generate the plot
            await Plotly.newPlot(tempDiv, [trace, oneToOneLine], layout, {displayModeBar: false});

            // Convert to image with optimized settings
            const imageData = await Plotly.toImage(tempDiv, {
                format: 'png',
                width: 350,  // Square dimensions for 45° chart
                height: 350,
                scale: 1     // Lower scale for smaller file size
            });

            // Clean up
            document.body.removeChild(tempDiv);

            return imageData;

        } catch (error) {
            console.error(`📊 Error generating scatter plot for ${well} - ${model}:`, error);
            return null;
        }
    }

    async generateTimeSeries(sheet, well, model) {
        try {
            console.log(`📊 Generating time series for ${well} - ${model}`);
            
            // Create a temporary div to generate the chart
            const tempDiv = document.createElement('div');
            tempDiv.id = `temp-timeseries-${Date.now()}`;
            tempDiv.style.width = '400px';
            tempDiv.style.height = '300px';
            tempDiv.style.position = 'absolute';
            tempDiv.style.left = '-9999px';
            document.body.appendChild(tempDiv);

            try {
                // Use the existing GenerateChart function to create the time series
                await GenerateChart(
                    tempDiv.id,
                    well,
                    sheet,
                    obsData,        // Global observed data
                    simData,        // Global simulated data
                    [model],        // Selected models array
                    '2020/01/01',   // Default date range
                    '2025/12/31',
                    {},             // Additional data
                    window.chartSettingsState || {}, // Chart settings
                    {}              // Date config
                );

                // Wait a moment for the chart to render
                await new Promise(resolve => setTimeout(resolve, 500));

                // Convert to image using Plotly with optimized settings
                const imageData = await Plotly.toImage(tempDiv, {
                    format: 'png',
                    width: 400,  // Reduced size for smaller file
                    height: 300,
                    scale: 1     // Lower scale for smaller file size
                });

                // Clean up
                document.body.removeChild(tempDiv);

                return imageData;

            } catch (chartError) {
                console.error(`📊 Error using GenerateChart for ${well} - ${model}:`, chartError);
                document.body.removeChild(tempDiv);
                return null;
            }

        } catch (error) {
            console.error(`📊 Error generating time series for ${well} - ${model}:`, error);
            return null;
        }
    }

    getTimeSeriesData(sheet, well, model) {
        try {
            if (model === 'observed') {
                // Get observed data
                if (!obsData || !obsData[sheet] || !obsData[sheet][well]) {
                    return null;
                }
                const wellData = obsData[sheet][well];
                return Object.keys(wellData).map(date => ({
                    date: date,
                    value: wellData[date]
                })).filter(d => !isNaN(d.value));
            } else {
                // Get simulated data
                if (!simData || !simData[sheet] || !simData[sheet][well] || !simData[sheet][well][model]) {
                    return null;
                }
                const wellData = simData[sheet][well][model];
                return Object.keys(wellData).map(date => ({
                    date: date,
                    value: wellData[date]
                })).filter(d => !isNaN(d.value));
            }
        } catch (error) {
            console.error(`Error getting time series data for ${well} - ${model}:`, error);
            return null;
        }
    }

    setExportingState(isExporting) {
        this.isExporting = isExporting;
        const button = document.getElementById('generate-pdf-btn');
        const progressContainer = document.getElementById('pdf-progress-container');
        
        if (button) {
            button.disabled = isExporting;
            button.innerHTML = isExporting ? 'Generando...' : 'Generar PDF';
        }
        
        if (progressContainer) {
            if (isExporting) {
                progressContainer.classList.remove('hidden');
                this.updateProgress(0, 'Iniciando generación...');
            } else {
                progressContainer.classList.add('hidden');
            }
        }
    }

    updateProgress(percent, text) {
        const progressBar = document.getElementById('pdf-progress-bar');
        const progressText = document.getElementById('pdf-progress-text');
        const progressPercent = document.getElementById('pdf-progress-percent');
        
        if (progressBar) {
            progressBar.style.width = `${percent}%`;
        }
        if (progressText) {
            progressText.textContent = text;
        }
        if (progressPercent) {
            progressPercent.textContent = `${Math.round(percent)}%`;
        }
    }

    showError(message) {
        this.showNotification(message, 'error');
    }

    showSuccess(message) {
        this.showNotification(message, 'success');
    }

    showNotification(message, type = 'info') {
        const existingNotification = document.querySelector('.pdf-notification');
        if (existingNotification) {
            existingNotification.remove();
        }

        const notification = document.createElement('div');
        notification.className = `pdf-notification fixed top-4 right-4 px-4 py-3 rounded-lg shadow-lg max-w-sm ${
            type === 'error' ? 'bg-red-500 text-white' : 
            type === 'success' ? 'bg-green-500 text-white' : 
            'bg-blue-500 text-white'
        }`;
        notification.style.zIndex = '1000000';
        
        notification.innerHTML = `
            <div class="flex items-center justify-between">
                <span class="text-sm font-medium">${message}</span>
                <button class="ml-3 text-white hover:text-gray-200 transition-colors" onclick="this.parentElement.parentElement.remove()">
                    <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"></path>
                    </svg>
                </button>
            </div>
        `;

        document.body.appendChild(notification);

        setTimeout(() => {
            if (notification.parentElement) {
                notification.remove();
            }
        }, 5000);
    }
}

document.addEventListener('DOMContentLoaded', () => {
    window.pdfExporter = new PDFExporter();
    console.log('📄 PDF Export functionality initialized');
});

window.PDFExporter = PDFExporter;
