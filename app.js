// State variables
let activeTab = 'actividades';
let activeActData = [];
let activeVisData = [];
const charts = {};

// Helper to destroy a chart if it exists
function destroyChart(name) {
    if (charts[name]) {
        charts[name].destroy();
        charts[name] = null;
    }
}

// Chart.js Default styling adjustments for dark theme
Chart.defaults.color = '#94a3b8';
Chart.defaults.borderColor = 'rgba(255, 255, 255, 0.06)';
Chart.defaults.font.family = "'Inter', sans-serif";

// Initialize Dashboard
document.addEventListener('DOMContentLoaded', () => {
    if (!window.dashboardData) {
        console.error("No data found!");
        return;
    }
    
    initializeFilters();
    resetFiltersAct();
    resetFiltersVis();
    
    // Initial Render
    switchDashboard('actividades');
});

// Switch between dashboard tabs
function switchDashboard(tab) {
    activeTab = tab;
    
    // Update tab button classes
    document.querySelectorAll('.tab-btn').forEach(btn => btn.classList.remove('active'));
    document.getElementById(`tab-${tab}`).classList.add('active');
    
    // Show/Hide views
    document.querySelectorAll('.dashboard-view').forEach(view => view.classList.remove('active'));
    document.getElementById(`view-${tab}`).classList.add('active');
    
    // Run updates for the selected view
    if (tab === 'actividades') {
        applyFiltersAct();
    } else {
        applyFiltersVis();
    }
}

// Populate drop-downs with unique values
function initializeFilters() {
    const actData = window.dashboardData.actividades;
    const visData = window.dashboardData.visitas;
    
    // 1. Get unique Institutions from both datasets and merge them
    const ieSet = new Set();
    actData.forEach(item => { if (item["Institución Educativa"]) ieSet.add(item["Institución Educativa"].trim()); });
    visData.forEach(item => { if (item["Institución Educativa"]) ieSet.add(item["Institución Educativa"].trim()); });
    
    const sortedIEs = Array.from(ieSet).sort();
    
    const actIeSelect = document.getElementById('act-filter-ie');
    const visIeSelect = document.getElementById('vis-filter-ie');
    
    sortedIEs.forEach(ie => {
        const opt1 = new Option(ie, ie);
        const opt2 = new Option(ie, ie);
        actIeSelect.add(opt1);
        visIeSelect.add(opt2);
    });
    
    // 2. Get unique Phases for activities
    const phaseSet = new Set();
    actData.forEach(item => { if (item["Fase en la que se encuentra"]) phaseSet.add(item["Fase en la que se encuentra"].trim()); });
    const sortedPhases = Array.from(phaseSet).sort();
    const phaseSelect = document.getElementById('act-filter-fase');
    sortedPhases.forEach(phase => {
        if(phase && phase !== "N/A") {
            phaseSelect.add(new Option(phase, phase));
        }
    });
    
    // 3. Get unique Weeks for activities
    const weekSet = new Set();
    actData.forEach(item => { 
        if (item["Semana"] !== undefined && item["Semana"] !== null && item["Semana"] !== "") {
            weekSet.add(parseFloat(item["Semana"]));
        }
    });
    const sortedWeeks = Array.from(weekSet).sort((a,b) => a - b);
    const weekSelect = document.getElementById('act-filter-semana');
    sortedWeeks.forEach(w => {
        weekSelect.add(new Option(`Semana ${w}`, w));
    });
    
    // 4. Get unique Visit Types (extracting general category)
    const typeSet = new Set();
    visData.forEach(item => { 
        if (item["Tipo de visita/actividad"]) {
            // Get category prefix before colon
            const rawType = item["Tipo de visita/actividad"].split(':')[0].trim();
            typeSet.add(rawType);
        }
    });
    const sortedTypes = Array.from(typeSet).sort();
    const typeSelect = document.getElementById('vis-filter-tipo');
    sortedTypes.forEach(t => {
        typeSelect.add(new Option(t, t));
    });
    
    // 5. Get unique Group Types
    const groupSet = new Set();
    visData.forEach(item => { if (item["Tipo de grupo visitante"]) groupSet.add(item["Tipo de grupo visitante"].trim()); });
    const sortedGroups = Array.from(groupSet).sort();
    const groupSelect = document.getElementById('vis-filter-grupo');
    sortedGroups.forEach(g => {
        if(g) {
            groupSelect.add(new Option(g, g));
        }
    });
}

// Reset filters for activities
function resetFiltersAct() {
    document.getElementById('act-filter-ie').value = "";
    document.getElementById('act-filter-fase').value = "";
    document.getElementById('act-filter-semana').value = "";
    document.getElementById('act-search').value = "";
    applyFiltersAct();
}

// Reset filters for visits
function resetFiltersVis() {
    document.getElementById('vis-filter-ie').value = "";
    document.getElementById('vis-filter-tipo').value = "";
    document.getElementById('vis-filter-grupo').value = "";
    document.getElementById('vis-search').value = "";
    applyFiltersVis();
}

// Filters logic: Actividades
function applyFiltersAct() {
    const ieFilter = document.getElementById('act-filter-ie').value.toLowerCase();
    const faseFilter = document.getElementById('act-filter-fase').value.toLowerCase();
    const semanaFilter = document.getElementById('act-filter-semana').value;
    const searchFilter = document.getElementById('act-search').value.toLowerCase();
    
    const allAct = window.dashboardData.actividades;
    
    activeActData = allAct.filter(item => {
        const ie = (item["Institución Educativa"] || "").toLowerCase();
        const fase = (item["Fase en la que se encuentra"] || "").toLowerCase();
        const semana = item["Semana"] !== undefined ? String(item["Semana"]) : "";
        const actRealizadas = (item["Actividades realizadas"] || "").toLowerCase();
        const dif = (item["¿Han presentado alguna dificultad significativa?"] || "").toLowerCase();
        
        // IE filter
        if (ieFilter && ie !== ieFilter) return false;
        
        // Phase filter
        if (faseFilter && fase !== faseFilter) return false;
        
        // Week filter
        if (semanaFilter && parseFloat(semana) !== parseFloat(semanaFilter)) return false;
        
        // Search filter
        if (searchFilter) {
            const matchesSearch = ie.includes(searchFilter) || 
                                  fase.includes(searchFilter) || 
                                  actRealizadas.includes(searchFilter) || 
                                  dif.includes(searchFilter);
            if (!matchesSearch) return false;
        }
        
        return true;
    });
    
    updateKPIsAct();
    renderChartsAct();
    renderTableAct();
}

// Filters logic: Visitas
function applyFiltersVis() {
    const ieFilter = document.getElementById('vis-filter-ie').value.toLowerCase();
    const tipoFilter = document.getElementById('vis-filter-tipo').value.toLowerCase();
    const grupoFilter = document.getElementById('vis-filter-grupo').value.toLowerCase();
    const searchFilter = document.getElementById('vis-search').value.toLowerCase();
    
    const allVis = window.dashboardData.visitas;
    
    activeVisData = allVis.filter(item => {
        const ie = (item["Institución Educativa"] || "").toLowerCase();
        const tipoVisita = (item["Tipo de visita/actividad"] || "").toLowerCase();
        const grupo = (item["Tipo de grupo visitante"] || "").toLowerCase();
        const obs = (item["Observaciones adicionales"] || "").toLowerCase();
        
        // IE filter
        if (ieFilter && ie !== ieFilter) return false;
        
        // Visit Type filter
        if (tipoFilter && !tipoVisita.startsWith(tipoFilter)) return false;
        
        // Group filter
        if (grupoFilter && grupo !== grupoFilter) return false;
        
        // Search filter
        if (searchFilter) {
            const matchesSearch = ie.includes(searchFilter) || 
                                  tipoVisita.includes(searchFilter) || 
                                  grupo.includes(searchFilter) || 
                                  obs.includes(searchFilter);
            if (!matchesSearch) return false;
        }
        
        return true;
    });
    
    updateKPIsVis();
    renderChartsVis();
    renderTableVis();
}

// Update KPI cards for Activities
function updateKPIsAct() {
    const totalReports = activeActData.length;
    
    let totalStudents = 0;
    let totalTeachers = 0;
    let riskSum = 0;
    let riskCount = 0;
    const uniqueIEs = new Set();
    
    activeActData.forEach(item => {
        if (item["Número de estudiantes impactados"] !== undefined) {
            const val = parseFloat(item["Número de estudiantes impactados"]);
            if (!isNaN(val)) totalStudents += val;
        }
        if (item["Número de docentes o padres acompañados"] !== undefined) {
            const val = parseFloat(item["Número de docentes o padres acompañados"]);
            if (!isNaN(val)) totalTeachers += val;
        }
        if (item["Nivel de riesgo o dificultad"] !== undefined && item["Nivel de riesgo o dificultad"] !== "") {
            const val = parseFloat(item["Nivel de riesgo o dificultad"]);
            if (!isNaN(val)) {
                riskSum += val;
                riskCount++;
            }
        }
        if (item["Institución Educativa"]) {
            uniqueIEs.add(item["Institución Educativa"].trim());
        }
    });
    
    const avgRisk = riskCount > 0 ? (riskSum / riskCount).toFixed(1) : "0.0";
    
    document.getElementById('kpi-act-total').textContent = totalReports.toLocaleString();
    document.getElementById('kpi-act-estudiantes').textContent = totalStudents.toLocaleString();
    document.getElementById('kpi-act-docentes').textContent = totalTeachers.toLocaleString();
    document.getElementById('kpi-act-riesgo').textContent = avgRisk;
    document.getElementById('kpi-act-ies').textContent = uniqueIEs.size.toLocaleString();
}

// Update KPI cards for Visits
function updateKPIsVis() {
    const totalVisits = activeVisData.length;
    
    let totalVisitors = 0;
    let durationSum = 0;
    let durationCount = 0;
    const uniqueIEs = new Set();
    
    activeVisData.forEach(item => {
        if (item["Cantidad de personas que participaron en la  visita"] !== undefined) {
            const val = parseFloat(item["Cantidad de personas que participaron en la  visita"]);
            if (!isNaN(val)) totalVisitors += val;
        }
        
        if (item["Duración de la visita"]) {
            // Parse duration like "2 horas" or "1.5 horas" or "1 hora"
            const match = String(item["Duración de la visita"]).match(/([0-9.]+)/);
            if (match) {
                const val = parseFloat(match[1]);
                if (!isNaN(val)) {
                    durationSum += val;
                    durationCount++;
                }
            }
        }
        
        if (item["Institución Educativa"]) {
            uniqueIEs.add(item["Institución Educativa"].trim());
        }
    });
    
    const avgDuration = durationCount > 0 ? (durationSum / durationCount).toFixed(1) + "h" : "0.0h";
    
    document.getElementById('kpi-vis-total').textContent = totalVisits.toLocaleString();
    document.getElementById('kpi-vis-personas').textContent = totalVisitors.toLocaleString();
    document.getElementById('kpi-vis-ies').textContent = uniqueIEs.size.toLocaleString();
    document.getElementById('kpi-vis-duracion').textContent = avgDuration;
}

// Render Activities Charts
function renderChartsAct() {
    // ----------------------------------------
    // Chart 1: Trend of Students & Risk per Week
    // ----------------------------------------
    destroyChart('actTrend');
    
    // Group by Week
    const weekData = {};
    activeActData.forEach(item => {
        const week = item["Semana"] ? parseFloat(item["Semana"]) : 0;
        if (!week) return;
        
        if (!weekData[week]) {
            weekData[week] = { students: 0, riskSum: 0, riskCount: 0 };
        }
        
        if (item["Número de estudiantes impactados"]) {
            weekData[week].students += parseFloat(item["Número de estudiantes impactados"]) || 0;
        }
        
        if (item["Nivel de riesgo o dificultad"] !== undefined && item["Nivel de riesgo o dificultad"] !== "") {
            const risk = parseFloat(item["Nivel de riesgo o dificultad"]);
            if (!isNaN(risk)) {
                weekData[week].riskSum += risk;
                weekData[week].riskCount++;
            }
        }
    });
    
    const sortedWeeks = Object.keys(weekData).map(Number).sort((a,b) => a - b);
    const chartLabels = sortedWeeks.map(w => `Semana ${w}`);
    const studentData = sortedWeeks.map(w => weekData[w].students);
    const riskData = sortedWeeks.map(w => weekData[w].riskCount > 0 ? (weekData[w].riskSum / weekData[w].riskCount).toFixed(1) : 0);
    
    const ctxTrend = document.getElementById('chart-act-trend').getContext('2d');
    charts['actTrend'] = new Chart(ctxTrend, {
        type: 'line',
        data: {
            labels: chartLabels,
            datasets: [
                {
                    label: 'Estudiantes Impactados',
                    data: studentData,
                    borderColor: '#6366f1',
                    backgroundColor: 'rgba(99, 102, 241, 0.15)',
                    borderWidth: 3,
                    fill: true,
                    tension: 0.3,
                    yAxisID: 'y'
                },
                {
                    label: 'Riesgo Promedio (1-5)',
                    data: riskData,
                    borderColor: '#ef4444',
                    backgroundColor: 'transparent',
                    borderWidth: 3,
                    pointStyle: 'rectRot',
                    pointRadius: 6,
                    tension: 0.3,
                    yAxisID: 'y1'
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            scales: {
                y: {
                    type: 'linear',
                    display: true,
                    position: 'left',
                    grid: { color: 'rgba(255, 255, 255, 0.05)' },
                    title: { display: true, text: 'Nro. Estudiantes' }
                },
                y1: {
                    type: 'linear',
                    display: true,
                    position: 'right',
                    min: 1,
                    max: 5,
                    grid: { drawOnChartArea: false },
                    title: { display: true, text: 'Riesgo (1 a 5)' }
                },
                x: {
                    grid: { color: 'rgba(255, 255, 255, 0.05)' }
                }
            },
            plugins: {
                legend: { position: 'top' },
                tooltip: { padding: 12 }
            }
        }
    });

    // ----------------------------------------
    // Chart 2: Phases Distribution
    // ----------------------------------------
    destroyChart('actFases');
    
    const phaseCounts = {};
    activeActData.forEach(item => {
        let phase = item["Fase en la que se encuentra"] || "Sin Definir";
        phase = phase.trim();
        if (phase === "N/A" || !phase) phase = "Sin Definir";
        
        phaseCounts[phase] = (phaseCounts[phase] || 0) + 1;
    });
    
    const ctxFases = document.getElementById('chart-act-fases').getContext('2d');
    charts['actFases'] = new Chart(ctxFases, {
        type: 'doughnut',
        data: {
            labels: Object.keys(phaseCounts),
            datasets: [{
                data: Object.values(phaseCounts),
                backgroundColor: ['#10b981', '#3b82f6', '#f59e0b', '#06b6d4', '#8b5cf6', '#ec4899', '#94a3b8'],
                borderWidth: 1,
                borderColor: 'rgba(15, 23, 42, 0.8)'
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { position: 'right' }
            },
            cutout: '65%'
        }
    });

    // ----------------------------------------
    // Chart 3: Areas Involved
    // ----------------------------------------
    destroyChart('actAreas');
    
    const areaCounts = {};
    activeActData.forEach(item => {
        const areasStr = item["Áreas involucradas"] || "";
        if (!areasStr) return;
        
        const list = areasStr.split(',').map(a => a.trim());
        list.forEach(area => {
            if (area) {
                areaCounts[area] = (areaCounts[area] || 0) + 1;
            }
        });
    });
    
    const sortedAreas = Object.entries(areaCounts).sort((a,b) => b[1] - a[1]);
    
    const ctxAreas = document.getElementById('chart-act-areas').getContext('2d');
    charts['actAreas'] = new Chart(ctxAreas, {
        type: 'bar',
        data: {
            labels: sortedAreas.map(a => a[0]),
            datasets: [{
                label: 'Cantidad de Reportes',
                data: sortedAreas.map(a => a[1]),
                backgroundColor: 'rgba(6, 182, 212, 0.65)',
                borderColor: '#06b6d4',
                borderWidth: 1.5,
                borderRadius: 4
            }]
        },
        options: {
            indexAxis: 'y',
            responsive: true,
            maintainAspectRatio: false,
            scales: {
                x: { grid: { color: 'rgba(255, 255, 255, 0.05)' } },
                y: { grid: { display: false } }
            },
            plugins: { legend: { display: false } }
        }
    });

    // ----------------------------------------
    // Chart 4: Reports by IE
    // ----------------------------------------
    destroyChart('actIes');
    
    const ieCounts = {};
    activeActData.forEach(item => {
        const ie = item["Institución Educativa"] || "Desconocido";
        ieCounts[ie] = (ieCounts[ie] || 0) + 1;
    });
    
    const sortedIes = Object.entries(ieCounts).sort((a,b) => b[1] - a[1]).slice(0, 10);
    
    const ctxIes = document.getElementById('chart-act-ies-bar').getContext('2d');
    charts['actIes'] = new Chart(ctxIes, {
        type: 'bar',
        data: {
            labels: sortedIes.map(a => a[0].length > 20 ? a[0].substring(0, 20) + '...' : a[0]),
            datasets: [{
                label: 'Cantidad de Reportes',
                data: sortedIes.map(a => a[1]),
                backgroundColor: 'rgba(99, 102, 241, 0.65)',
                borderColor: '#6366f1',
                borderWidth: 1.5,
                borderRadius: 4
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            scales: {
                y: { grid: { color: 'rgba(255, 255, 255, 0.05)' } },
                x: { grid: { display: false } }
            },
            plugins: { legend: { display: false } }
        }
    });
}

// Render Visits Charts
function renderChartsVis() {
    // ----------------------------------------
    // Chart 1: Trend of Visits & Visitors over Time
    // ----------------------------------------
    destroyChart('visTrend');
    
    const dateData = {};
    activeVisData.forEach(item => {
        let dateStr = item["Fecha de la visita"];
        if (!dateStr) return;
        
        // Group by month-year or specific date. Let's group by Date first
        if (!dateData[dateStr]) {
            dateData[dateStr] = { visits: 0, people: 0 };
        }
        dateData[dateStr].visits++;
        if (item["Cantidad de personas que participaron en la  visita"]) {
            dateData[dateStr].people += parseFloat(item["Cantidad de personas que participaron en la  visita"]) || 0;
        }
    });
    
    const sortedDates = Object.keys(dateData).sort();
    
    const ctxTrend = document.getElementById('chart-vis-trend').getContext('2d');
    charts['visTrend'] = new Chart(ctxTrend, {
        type: 'line',
        data: {
            labels: sortedDates,
            datasets: [
                {
                    label: 'Cantidad de Visitas',
                    data: sortedDates.map(d => dateData[d].visits),
                    borderColor: '#06b6d4',
                    backgroundColor: 'rgba(6, 182, 212, 0.1)',
                    borderWidth: 2,
                    tension: 0.3,
                    yAxisID: 'y'
                },
                {
                    label: 'Total Asistentes',
                    data: sortedDates.map(d => dateData[d].people),
                    borderColor: '#10b981',
                    backgroundColor: 'rgba(16, 185, 129, 0.1)',
                    borderWidth: 3,
                    fill: true,
                    tension: 0.3,
                    yAxisID: 'y1'
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            scales: {
                y: {
                    type: 'linear',
                    display: true,
                    position: 'left',
                    grid: { color: 'rgba(255, 255, 255, 0.05)' },
                    title: { display: true, text: 'Visitas' }
                },
                y1: {
                    type: 'linear',
                    display: true,
                    position: 'right',
                    grid: { drawOnChartArea: false },
                    title: { display: true, text: 'Asistentes' }
                },
                x: {
                    grid: { color: 'rgba(255, 255, 255, 0.05)' }
                }
            }
        }
    });

    // ----------------------------------------
    // Chart 2: Visit Types Distribution
    // ----------------------------------------
    destroyChart('visTipos');
    
    const typeCounts = {};
    activeVisData.forEach(item => {
        if (item["Tipo de visita/actividad"]) {
            const rawType = item["Tipo de visita/actividad"].split(':')[0].trim();
            typeCounts[rawType] = (typeCounts[rawType] || 0) + 1;
        }
    });
    
    const ctxTipos = document.getElementById('chart-vis-tipos').getContext('2d');
    charts['visTipos'] = new Chart(ctxTipos, {
        type: 'doughnut',
        data: {
            labels: Object.keys(typeCounts),
            datasets: [{
                data: Object.values(typeCounts),
                backgroundColor: ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6'],
                borderWidth: 1,
                borderColor: 'rgba(15, 23, 42, 0.8)'
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { position: 'right' }
            },
            cutout: '65%'
        }
    });

    // ----------------------------------------
    // Chart 3: Group Types
    // ----------------------------------------
    destroyChart('visGrupos');
    
    const groupCounts = {};
    activeVisData.forEach(item => {
        let g = item["Tipo de grupo visitante"] || "Otros";
        g = g.trim();
        if(!g) g = "Otros";
        groupCounts[g] = (groupCounts[g] || 0) + 1;
    });
    
    const sortedGroups = Object.entries(groupCounts).sort((a,b) => b[1] - a[1]);
    
    const ctxGrupos = document.getElementById('chart-vis-grupos').getContext('2d');
    charts['visGrupos'] = new Chart(ctxGrupos, {
        type: 'bar',
        data: {
            labels: sortedGroups.map(g => g[0].length > 20 ? g[0].substring(0, 20) + '...' : g[0]),
            datasets: [{
                label: 'Cantidad de Visitas',
                data: sortedGroups.map(g => g[1]),
                backgroundColor: 'rgba(245, 158, 11, 0.65)',
                borderColor: '#f59e0b',
                borderWidth: 1.5,
                borderRadius: 4
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            scales: {
                y: { grid: { color: 'rgba(255, 255, 255, 0.05)' } },
                x: { grid: { display: false } }
            },
            plugins: { legend: { display: false } }
        }
    });

    // ----------------------------------------
    // Chart 4: Visits by IE
    // ----------------------------------------
    destroyChart('visIes');
    
    const ieCounts = {};
    activeVisData.forEach(item => {
        const ie = item["Institución Educativa"] || "Desconocido";
        ieCounts[ie] = (ieCounts[ie] || 0) + 1;
    });
    
    const sortedIes = Object.entries(ieCounts).sort((a,b) => b[1] - a[1]).slice(0, 10);
    
    const ctxIes = document.getElementById('chart-vis-ies-bar').getContext('2d');
    charts['visIes'] = new Chart(ctxIes, {
        type: 'bar',
        data: {
            labels: sortedIes.map(a => a[0].length > 20 ? a[0].substring(0, 20) + '...' : a[0]),
            datasets: [{
                label: 'Cantidad de Visitas',
                data: sortedIes.map(a => a[1]),
                backgroundColor: 'rgba(16, 185, 129, 0.65)',
                borderColor: '#10b981',
                borderWidth: 1.5,
                borderRadius: 4
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            scales: {
                y: { grid: { color: 'rgba(255, 255, 255, 0.05)' } },
                x: { grid: { display: false } }
            },
            plugins: { legend: { display: false } }
        }
    });
}

// Populate Activities Table
function renderTableAct() {
    const tbody = document.getElementById('table-act-body');
    tbody.innerHTML = "";
    
    if (activeActData.length === 0) {
        tbody.innerHTML = `<tr><td colspan="8"><div class="empty-state"><i class="fa-solid fa-folder-open"></i><p>No se encontraron registros que coincidan con los filtros aplicados.</p></div></td></tr>`;
        return;
    }
    
    activeActData.forEach((item, index) => {
        const tr = document.createElement('tr');
        tr.onclick = () => showActDetail(index);
        
        // Date formatting
        const dateVal = item["Fecha de la actividad o desarrollo del proyecto"] || item["Fecha de ingreso de la información"] || "";
        
        // Risk Badge
        const risk = parseFloat(item["Nivel de riesgo o dificultad"]) || 1;
        let riskClass = "badge-success";
        if (risk >= 4) riskClass = "badge-danger";
        else if (risk >= 3) riskClass = "badge-warning";
        
        // Snippet of activity
        const actText = item["Actividades realizadas"] || "";
        const snippet = actText.length > 80 ? actText.substring(0, 80) + '...' : actText;
        
        tr.innerHTML = `
            <td>${dateVal}</td>
            <td style="font-weight:600; color:white;">${item["Institución Educativa"] || ""}</td>
            <td><span class="badge badge-default">Semana ${item["Semana"] || 0}</span></td>
            <td><span class="badge badge-info">${item["Fase en la que se encuentra"] || "N/A"}</span></td>
            <td style="max-width:350px;">${snippet}</td>
            <td>${parseFloat(item["Número de estudiantes impactados"] || 0).toLocaleString()}</td>
            <td><span class="badge ${riskClass}"><i class="fa-solid fa-triangle-exclamation"></i> Nivel ${risk}</span></td>
            <td><button class="evidence-link-btn" style="padding: 4px 8px; font-size:11px;" onclick="event.stopPropagation(); showActDetail(${index})"><i class="fa-solid fa-eye"></i> Detalle</button></td>
        `;
        
        tbody.appendChild(tr);
    });
}

// Populate Visits Table
function renderTableVis() {
    const tbody = document.getElementById('table-vis-body');
    tbody.innerHTML = "";
    
    if (activeVisData.length === 0) {
        tbody.innerHTML = `<tr><td colspan="8"><div class="empty-state"><i class="fa-solid fa-folder-open"></i><p>No se encontraron registros de visitas que coincidan con los filtros.</p></div></td></tr>`;
        return;
    }
    
    activeVisData.forEach((item, index) => {
        const tr = document.createElement('tr');
        tr.onclick = () => showVisDetail(index);
        
        const dateVal = item["Fecha de la visita"] || item["Fecha de ingreso de la información"] || "";
        
        // Extract category prefix
        const typeRaw = item["Tipo de visita/actividad"] || "";
        const typePrefix = typeRaw.split(':')[0].trim();
        
        let typeClass = "badge-default";
        if (typePrefix.includes("Exploración")) typeClass = "badge-blue";
        else if (typePrefix.includes("Inmersión")) typeClass = "badge-success";
        else if (typePrefix.includes("Desarrollo")) typeClass = "badge-warning";
        
        const obsText = item["Observaciones adicionales"] || "";
        const snippet = obsText.length > 80 ? obsText.substring(0, 80) + '...' : obsText;
        
        tr.innerHTML = `
            <td>${dateVal}</td>
            <td style="font-weight:600; color:white;">${item["Institución Educativa"] || ""}</td>
            <td>${item["Duración de la visita"] || ""}</td>
            <td>${parseFloat(item["Cantidad de personas que participaron en la  visita"] || 0).toLocaleString()}</td>
            <td><span class="badge ${typeClass}">${typePrefix}</span></td>
            <td><span class="badge badge-info">${item["Tipo de grupo visitante"] || ""}</span></td>
            <td style="max-width:350px;">${snippet}</td>
            <td><button class="evidence-link-btn" style="padding: 4px 8px; font-size:11px;" onclick="event.stopPropagation(); showVisDetail(${index})"><i class="fa-solid fa-eye"></i> Detalle</button></td>
        `;
        
        tbody.appendChild(tr);
    });
}

// Detailed Modal: Activity
function showActDetail(index) {
    const record = activeActData[index];
    document.getElementById('modal-title').innerHTML = `<i class="fa-solid fa-file-invoice"></i> Detalle del Reporte de Actividades`;
    
    // Parse areas
    const areas = (record["Áreas involucradas"] || "").split(',').map(a => `<span class="badge badge-info">${a.trim()}</span>`).join(' ');
    
    // Parse grades
    const grades = (record["Grado escolar"] || "").split(',').map(g => `<span class="badge grade-badge">${g.trim()}</span>`).join(' ');
    
    // Parse evidences
    const evidencesStr = record["Evidencias"] || "";
    let evidenceHTML = `<p style="font-style: italic; color:#94a3b8;">No se registraron evidencias en este reporte.</p>`;
    if (evidencesStr) {
        const list = evidencesStr.split(',').map(l => l.trim()).filter(l => l.startsWith('http'));
        if(list.length > 0) {
            evidenceHTML = `<div class="evidence-links-container">` + 
                list.map((link, idx) => `<a href="${link}" target="_blank" class="evidence-link-btn"><i class="fa-solid fa-link"></i> Enlace Evidencia ${idx + 1}</a>`).join('') + 
                `</div>`;
        }
    }
    
    // Risk status
    const risk = parseFloat(record["Nivel de riesgo o dificultad"]) || 1;
    let riskHTML = `<span class="badge badge-success">Bajo (Nivel ${risk})</span>`;
    if (risk >= 4) riskHTML = `<span class="badge badge-danger">Alto (Nivel ${risk})</span>`;
    else if (risk >= 3) riskHTML = `<span class="badge badge-warning">Medio (Nivel ${risk})</span>`;
    
    const bodyContent = `
        <div class="modal-meta-grid">
            <div class="meta-item">
                <label>Institución Educativa</label>
                <span>${record["Institución Educativa"] || 'N/A'}</span>
            </div>
            <div class="meta-item">
                <label>Semana</label>
                <span>Semana ${record["Semana"] || '0'}</span>
            </div>
            <div class="meta-item">
                <label>Fase Actual</label>
                <span>${record["Fase en la que se encuentra"] || 'N/A'}</span>
            </div>
            <div class="meta-item">
                <label>Fecha Reportada</label>
                <span>${record["Fecha de la actividad o desarrollo del proyecto"] || record["Fecha de ingreso de la información"] || 'N/A'}</span>
            </div>
            <div class="meta-item">
                <label>Estudiantes Impactados</label>
                <span>${parseFloat(record["Número de estudiantes impactados"] || 0).toLocaleString()}</span>
            </div>
            <div class="meta-item">
                <label>Docentes Acompañados</label>
                <span>${parseFloat(record["Número de docentes o padres acompañados"] || 0).toLocaleString()}</span>
            </div>
            <div class="meta-item">
                <label>Nivel de Riesgo</label>
                <span>${riskHTML}</span>
            </div>
            <div class="meta-item">
                <label>Reportado por</label>
                <span style="font-size:12px; color:#cbd5e1;">${record["Dirección de correo electrónico"] || 'Coordinador'}</span>
            </div>
        </div>
        
        <div class="modal-content-section">
            <h5>Áreas Involucradas</h5>
            <div>${areas || 'N/A'}</div>
        </div>
        
        <div class="modal-content-section">
            <h5>Grados Involucrados</h5>
            <div style="display:flex; flex-wrap:wrap; gap:4px;">${grades || 'N/A'}</div>
        </div>

        <div class="modal-content-section">
            <h5>Proyecto o Actividad Principal</h5>
            <p>${record["Tipo de visita o actividad"] || 'No especificado'}</p>
        </div>
        
        <div class="modal-content-section">
            <h5>Descripción de Actividades Realizadas</h5>
            <p>${record["Actividades realizadas"] || 'Sin descripción'}</p>
        </div>
        
        <div class="modal-content-section">
            <h5>Avance frente a Semana Anterior</h5>
            <p>${record["Avance concreto frente a la semana anterior"] || 'Sin registrar'}</p>
        </div>
        
        <div class="modal-content-section">
            <h5>Dificultades Presentadas</h5>
            <p>${record["¿Han presentado alguna dificultad significativa?"] || 'Ninguna dificultad reportada'}</p>
        </div>
        
        <div class="modal-content-section">
            <h5>Apoyo Requerido por la Universidad</h5>
            <p>${record["Apoyo requerido por parte de la Universidad"] || 'No se requiere apoyo por el momento'}</p>
        </div>
        
        <div class="modal-content-section">
            <h5>Registros Audiovisuales (Evidencias)</h5>
            ${evidenceHTML}
        </div>
    `;
    
    document.getElementById('modal-body-content').innerHTML = bodyContent;
    document.getElementById('details-modal').classList.add('active');
}

// Detailed Modal: Visit
function showVisDetail(index) {
    const record = activeVisData[index];
    document.getElementById('modal-title').innerHTML = `<i class="fa-solid fa-users"></i> Detalle del Registro de Visita`;
    
    // Parse evidences
    const evidencesStr = record["Adjunte los registros audiovisuales"] || "";
    let evidenceHTML = `<p style="font-style: italic; color:#94a3b8;">No se registraron imágenes/videos en esta visita.</p>`;
    if (evidencesStr) {
        const list = evidencesStr.split(',').map(l => l.trim()).filter(l => l.startsWith('http'));
        if(list.length > 0) {
            evidenceHTML = `<div class="evidence-links-container">` + 
                list.map((link, idx) => `<a href="${link}" target="_blank" class="evidence-link-btn"><i class="fa-solid fa-image"></i> Archivo Adjunto ${idx + 1}</a>`).join('') + 
                `</div>`;
        }
    }
    
    // Parse Attendance Sheet
    const attStr = record["Adjunte asistencia"] || "";
    let attHTML = `<p style="font-style: italic; color:#94a3b8;">No se adjuntó lista de asistencia física.</p>`;
    if (attStr) {
        const list = attStr.split(',').map(l => l.trim()).filter(l => l.startsWith('http'));
        if(list.length > 0) {
            attHTML = `<div class="evidence-links-container">` + 
                list.map((link, idx) => `<a href="${link}" target="_blank" class="evidence-link-btn" style="background:var(--color-success-light); color:var(--color-success); border-color:rgba(16, 185, 129, 0.3);"><i class="fa-solid fa-clipboard-user"></i> Lista de Asistencia</a>`).join('') + 
                `</div>`;
        }
    }
    
    const bodyContent = `
        <div class="modal-meta-grid">
            <div class="meta-item">
                <label>Institución Educativa</label>
                <span>${record["Institución Educativa"] || 'N/A'}</span>
            </div>
            <div class="meta-item">
                <label>Fecha de Visita</label>
                <span>${record["Fecha de la visita"] || record["Fecha de ingreso de la información"] || 'N/A'}</span>
            </div>
            <div class="meta-item">
                <label>Duración</label>
                <span>${record["Duración de la visita"] || 'N/A'}</span>
            </div>
            <div class="meta-item">
                <label>Participantes</label>
                <span>${parseFloat(record["Cantidad de personas que participaron en la  visita"] || 0).toLocaleString()}</span>
            </div>
            <div class="meta-item">
                <label>Grupo Visitante</label>
                <span>${record["Tipo de grupo visitante"] || 'N/A'}</span>
            </div>
            <div class="meta-item">
                <label>Registrado por</label>
                <span style="font-size:12px; color:#cbd5e1;">${record["Dirección de correo electrónico"] || 'Coordinador'}</span>
            </div>
        </div>
        
        <div class="modal-content-section">
            <h5>Tipo de Visita/Actividad</h5>
            <p style="font-weight:600; color:white;">${record["Tipo de visita/actividad"] || 'No clasificado'}</p>
        </div>
        
        <div class="modal-content-section">
            <h5>Observaciones Adicionales</h5>
            <p>${record["Observaciones adicionales"] || 'Sin observaciones'}</p>
        </div>
        
        <div class="modal-content-section">
            <h5>Registro Asistencia</h5>
            ${attHTML}
        </div>
        
        <div class="modal-content-section">
            <h5>Registros Audiovisuales</h5>
            ${evidenceHTML}
        </div>
    `;
    
    document.getElementById('modal-body-content').innerHTML = bodyContent;
    document.getElementById('details-modal').classList.add('active');
}

// Close Modal window
function closeModal(event) {
    if (event === null || event.target.classList.contains('modal-overlay')) {
        document.getElementById('details-modal').classList.remove('active');
    }
}
