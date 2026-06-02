// Global variables
let rawData = [];
let x = [];
let y = [];
let chart;
let currentModel = null;

// Load data on startup
window.addEventListener('DOMContentLoaded', () => {
    const savedData = localStorage.getItem('uniCSVData');
    if (savedData) {
        parseCSV(savedData, false);
        showToast("Welcome back! Data loaded.");
    }
});

// Csv upload listener 
const fileInput = document.getElementById("fileInput");
if (fileInput) {
    fileInput.addEventListener("change", function(event) {
    const file = event.target.files[0];
    if (!file) return;

    const reader = new FileReader();

    reader.onload = function(e) {
        const text = e.target.result;
        parseCSV(text, true);
        showToast("Data Imported Successfully!");
    };

    reader.readAsText(file);
    });
}

// Csv parser 

function parseCSV(text, shouldSave) {
    if (!text || text.trim() === "") return;
    const lines = text.trim().split('\n');
    rawData = lines.map(line => line.split(',').map(cell => cell.trim()));
    
    if (shouldSave) {
        localStorage.setItem('uniCSVData', text);
    }

    // Calculate Financials (Smarter Feature)
    calculateFinance();

    // Populate selection dropdowns for regression
    const xSelect = document.getElementById("xSelect");
    const ySelect = document.getElementById("ySelect");
    
    if (xSelect && ySelect && rawData.length > 0) {
        xSelect.innerHTML = "";
        ySelect.innerHTML = "";
        rawData[0].forEach((header, index) => {
            let optX = new Option(header || `Col ${index}`, index);
            let optY = new Option(header || `Col ${index}`, index);
            xSelect.add(optX);
            ySelect.add(optY);
        });
    }

    updateStats();
    updateDashboardTables();
    document.getElementById('dataStatus').style.display = 'block';
    console.log("CSV parsed:", rawData.length, "rows");
}

function updateDashboardTables() {
    renderTable("studentTable", rawData.slice(1, 6)); // Show first 5 in dashboard
    renderTable("fullStudentTable", rawData);
}

function calculateFinance() {
    const headers = rawData[0].map(h => h.toLowerCase());
    const feeIdx = headers.findIndex(h => h.includes('fee') || h.includes('amount'));
    
    if (feeIdx !== -1) {
        let total = 0;
        for (let i = 1; i < rawData.length; i++) {
            let val = parseFloat(rawData[i][feeIdx]);
            if (!isNaN(val)) total += val;
        }
        const revEl = document.getElementById("revenueStats");
        if (revEl) {
            revEl.innerText = "$" + total.toLocaleString();
        }
    }
}

function updateStats() {
    const studentCountEl = document.getElementById("studentCount");
    const avgPerfEl = document.getElementById("avgPerformance");
    
    if (!rawData || rawData.length < 2) return;

    if (studentCountEl) {
        studentCountEl.innerText = (rawData.length - 1).toLocaleString();
    }

    // Smarter calculation: Look for Grade/GPA columns
    const headers = rawData[0].map(h => h.toLowerCase());
    const gradeIdx = headers.findIndex(h => h.includes('grade') || h.includes('gpa'));
    
    if (gradeIdx !== -1 && avgPerfEl) {
        let sum = 0, count = 0;
        for (let i = 1; i < rawData.length; i++) {
            let val = parseFloat(rawData[i][gradeIdx]);
            if (!isNaN(val)) { sum += val; count++; }
        }
        avgPerfEl.innerText = count > 0 ? (sum / count).toFixed(2) : "N/A";
    }
}

function showToast(msg) {
    const toast = document.getElementById("toast");
    if (toast) {
        toast.innerText = msg;
        toast.classList.add("show");
        setTimeout(() => toast.classList.remove("show"), 3000);
    }
}

function resetAllData() {
    if(confirm("Are you sure you want to clear all imported data?")) {
        localStorage.removeItem('uniCSVData');
        location.reload();
    }
}

function renderTable(tableId, data) {
    const table = document.getElementById(tableId);
    if (!table || data.length === 0) return;

    let html = "<thead><tr>" + data[0].map(h => `<th>${h}</th>`).join("") + "</tr></thead>";
    html += "<tbody>";
    for (let i = 1; i < data.length; i++) {
        html += "<tr>" + data[i].map(d => `<td>${d}</td>`).join("") + "</tr>";
    }
    html += "</tbody>";
    table.innerHTML = html;
}

function applyColumns() {
    const xSelect = document.getElementById("xSelect");
    const ySelect = document.getElementById("ySelect");

    if (!xSelect || !ySelect) {
        console.error("Selection elements not found");
        return;
    }

    let xIndex = xSelect.value;
    let yIndex = ySelect.value;

    x = [];
    y = [];

    rawData.forEach(row => {
        let xVal = parseFloat(row[xIndex]);
        let yVal = parseFloat(row[yIndex]);

        // Only keep valid numeric values
        if (!isNaN(xVal) && !isNaN(yVal)) {
            x.push(xVal);
            y.push(yVal);
        }
    });

    if (x.length < 2) {
        alert("Selected columns need at least two numeric data points.");
        return;
    }

    console.log("X:", x.slice(0,5));
    console.log("Y:", y.slice(0,5));

    currentModel = linearRegression(x, y);
    drawChart();
}

// Regression logic 

function linearRegression(x, y) {
    let n = x.length;
    let sumX = 0, sumY = 0, sumXY = 0, sumXX = 0;

    for (let i = 0; i < n; i++) {
        sumX += x[i];
        sumY += y[i];
        sumXY += x[i] * y[i];
        sumXX += x[i] * x[i];
    }

    let denominator = (n * sumXX - sumX * sumX);
    if (denominator === 0) return null;

    let slope = (n * sumXY - sumX * sumY) / denominator;
    let intercept = (sumY - slope * sumX) / n;

    return { slope, intercept };
}

// Chart drawing 

function drawChart() {
    const canvas = document.getElementById('chart');
    if (!canvas || x.length === 0 || !currentModel) return;

    let ctx = canvas.getContext('2d');
    let model = currentModel;

    let regressionLine = x.map(val => model.slope * val + model.intercept);

    if (chart) chart.destroy();

    chart = new Chart(ctx, {
        type: 'scatter',
        data: {
            datasets: [
                {
                    label: 'Data Points',
                    data: x.map((val, i) => ({ x: val, y: y[i] })),
                    backgroundColor: 'rgba(59, 130, 246, 0.5)'
                },
                {
                    label: 'Regression Line',
                    data: x.map((val, i) => ({ x: val, y: regressionLine[i] })),
                    borderColor: 'rgba(239, 68, 68, 1)',
                    type: 'line'
                }
            ]
        }
    });
}

// Prediction function 

function predict() {
    const inputEl = document.getElementById("inputX");
    const resultEl = document.getElementById("result");

    if (!inputEl || !resultEl) return;

    let input = parseFloat(inputEl.value);
    
    if (isNaN(input)) {
        resultEl.innerText = "Error: Invalid input";
        return;
    }

    if (!currentModel) {
        resultEl.innerText = "Error: Model not trained";
        return;
    }

    let prediction = currentModel.slope * input + currentModel.intercept;

    resultEl.innerText =
        "Predicted Y: " + prediction.toFixed(2);
}

// --- ID Card Live Update ---
function updateIDCard() {
    const name = document.getElementById('idName').value || "Muheke Musa";
    const id = document.getElementById('idNumber').value || "UMS-XXXX-XXX";
    const major = document.getElementById('idMajor').value || "Student";

    document.getElementById('cardNameDisplay').innerText = name;
    document.getElementById('cardIdDisplay').innerText = "ID: " + id;
    document.getElementById('cardMajorDisplay').innerText = major;
}

// --- Role Switcher Logic ---
const roleSwitcher = document.getElementById('roleSwitcher');
if (roleSwitcher) {
    roleSwitcher.addEventListener('change', (e) => {
        const role = e.target.value;
        showToast(`Switched to ${role.toUpperCase()} mode`);
        document.body.setAttribute('data-role', role);
        
        // Auto-navigate to landing if current section becomes restricted
        const activeItem = document.querySelector('.nav-item.active');
        if (activeItem && activeItem.classList.contains('role-admin') && role !== 'admin') {
            const homeNav = document.querySelector('[data-section="landing"]');
            if (homeNav) homeNav.click();
        }
    });
    // Set initial role
    document.body.setAttribute('data-role', roleSwitcher.value);
}

// --- Sidebar Toggle for Mobile ---
const menuToggleButton = document.getElementById('menuToggle');
const sidebar = document.querySelector('.sidebar');

if (menuToggleButton && sidebar) {
    menuToggleButton.addEventListener('click', () => {
        sidebar.classList.toggle('active');
    });
}

// Close sidebar when clicking outside (optional, but good UX)
window.addEventListener('click', (event) => {
    if (window.innerWidth <= 768 && sidebar.classList.contains('active')) {
        if (!sidebar.contains(event.target) && !menuToggleButton.contains(event.target)) {
            sidebar.classList.remove('active');
        }
    }
});

// --- Navigation Logic ---

document.querySelectorAll('.nav-item').forEach(item => {
    item.addEventListener('click', function(e) {
        e.preventDefault(); // Prevent page jump from <a> tags

        // 1. Update Active Class in Sidebar
        document.querySelectorAll('.nav-item').forEach(nav => nav.classList.remove('active'));
        this.classList.add('active');

        // 2. Switch Content Sections
        const sectionId = this.getAttribute('data-section');
        document.querySelectorAll('.content-section').forEach(section => {
            section.style.display = 'none';
        });
        
        const targetSection = document.getElementById(`${sectionId}-section`);
        if (targetSection) {
            targetSection.style.display = 'block';
        }

        // 3. Update Header Title
        const viewTitle = document.getElementById('viewTitle');
        if (viewTitle) {
            const sectionName = this.innerText.trim();
            viewTitle.innerText = sectionName === 'Dashboard' ? 'Dashboard Overview' : sectionName + ' Management';
        }

        // 4. Close sidebar on mobile after selection
        if (window.innerWidth <= 768 && sidebar.classList.contains('active')) {
            sidebar.classList.remove('active');
        }
    });
});

// --- Search Logic ---
const globalSearch = document.getElementById('globalSearch');
if (globalSearch) {
    globalSearch.addEventListener('input', (e) => {
        const term = e.target.value.toLowerCase();
        const rows = document.querySelectorAll('table tbody tr');
        
        rows.forEach(row => {
            const text = row.innerText.toLowerCase();
            row.style.display = text.includes(term) ? '' : 'none';
        });
    });
}

// --- Modal Handling (Information Entry) ---

const modalSelectors = {
    'addStudentBtn': 'addStudentModal',
    'addFacultyBtn': 'addFacultyModal',
    'addCourseBtn': 'addCourseModal'
};

// Open Modals
Object.keys(modalSelectors).forEach(btnId => {
    const btn = document.getElementById(btnId);
    if (btn) {
        btn.addEventListener('click', () => {
            const modal = document.getElementById(modalSelectors[btnId]);
            if (modal) modal.style.display = 'block';
        });
    }
});

// Close Modals via Close Button
document.querySelectorAll('.close-button').forEach(btn => {
    btn.addEventListener('click', function() {
        this.closest('.modal').style.display = 'none';
    });
});

// Close Modals when clicking outside the content
window.addEventListener('click', (event) => {
    if (event.target.classList.contains('modal')) {
        event.target.style.display = 'none';
    }
});

// --- Theme Toggle (Dark Mode) ---

const themeToggle = document.getElementById('themeToggle');
if (themeToggle) {
    themeToggle.addEventListener('click', () => {
        document.body.classList.toggle('dark-mode');
        const isDark = document.body.classList.contains('dark-mode');
        
        // Update icon and text
        themeToggle.innerHTML = isDark 
            ? '<i class="fas fa-sun"></i> Light Mode' 
            : '<i class="fas fa-moon"></i> Dark Mode';
        
        // Local storage for persistence
        localStorage.setItem('theme', isDark ? 'dark' : 'light');
    });
}

// Check for saved theme preference
if (localStorage.getItem('theme') === 'dark') {
    document.body.classList.add('dark-mode');
}
