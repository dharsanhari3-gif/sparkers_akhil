class ExpenseTracker {
    constructor() {
        this.transactions = JSON.parse(localStorage.getItem('transactions')) || [];
        this.filters = { category: 'all', type: 'all' };
        this.categoryChart = null;
        this.monthlyChart = null;
        this.init();
    }

    init() {
        this.setupEventListeners();
        this.setDefaultDate();
        this.renderTransactions();
        this.updateSummary();
        this.initCharts();
    }

    setupEventListeners() {
        document.getElementById('transaction-form').addEventListener('submit', e => {
            e.preventDefault();
            this.addTransaction();
        });

        document.getElementById('filter-category').addEventListener('change', e => {
            this.filters.category = e.target.value;
            this.renderTransactions();
        });

        document.getElementById('filter-type').addEventListener('change', e => {
            this.filters.type = e.target.value;
            this.renderTransactions();
        });

        document.getElementById('clear-filters').addEventListener('click', () => {
            this.clearFilters();
        });
    }

    setDefaultDate() {
        document.getElementById('date').value =
            new Date().toISOString().split('T')[0];
    }

    addTransaction() {
        const description = document.getElementById('description').value.trim();
        const amount = parseFloat(document.getElementById('amount').value);
        const category = document.getElementById('category').value;
        const type = document.querySelector('input[name="type"]:checked').value;
        const date = document.getElementById('date').value;

        if (!description || !amount || !category || !date) {
            this.showNotification('Please fill in all fields', 'error');
            return;
        }

        const transaction = {
            id: Date.now(),
            description,
            amount,
            category,
            type,
            date,
            timestamp: new Date().toISOString()
        };

        this.transactions.unshift(transaction);
        this.saveTransactions();
        this.renderTransactions();
        this.updateSummary();
        this.updateCharts();

        if (transaction.type === 'expense') {
            this.showExpenseAlert(transaction);
        }

        this.resetForm();
        this.showNotification('Transaction added successfully!', 'success');
    }

    deleteTransaction(id) {
        if (confirm('Are you sure you want to delete this transaction?')) {
            this.transactions = this.transactions.filter(t => t.id !== id);
            this.saveTransactions();
            this.renderTransactions();
            this.updateSummary();
            this.updateCharts();
            this.showNotification('Transaction deleted', 'info');
        }
    }

    saveTransactions() {
        localStorage.setItem('transactions', JSON.stringify(this.transactions));
    }

    renderTransactions() {
        const list = document.getElementById('transaction-list');
        const empty = document.getElementById('no-transactions');
        const data = this.getFilteredTransactions();

        if (data.length === 0) {
            list.innerHTML = '';
            empty.style.display = 'block';
            return;
        }

        empty.style.display = 'none';

        list.innerHTML = data.map(t => `
            <div class="transaction-item ${t.type}">
                <div class="transaction-info">
                    <div class="transaction-header">
                        <span class="description">${this.escapeHtml(t.description)}</span>
                        <span class="amount ${t.type}">
                            ${t.type === 'expense' ? '-' : '+'}$${t.amount.toFixed(2)}
                        </span>
                    </div>
                    <div class="transaction-details">
                        <span>${this.getCategoryIcon(t.category)} ${this.capitalizeFirst(t.category)}</span>
                        <span>${this.formatDate(t.date)}</span>
                    </div>
                </div>
                <button class="delete-btn" onclick="tracker.deleteTransaction(${t.id})">✕</button>
            </div>
        `).join('');
    }

    getFilteredTransactions() {
        return this.transactions.filter(t =>
            (this.filters.category === 'all' || t.category === this.filters.category) &&
            (this.filters.type === 'all' || t.type === this.filters.type)
        );
    }

    clearFilters() {
        this.filters = { category: 'all', type: 'all' };
        document.getElementById('filter-category').value = 'all';
        document.getElementById('filter-type').value = 'all';
        this.renderTransactions();
    }

    updateSummary() {
        const income = this.transactions.filter(t => t.type === 'income')
            .reduce((s, t) => s + t.amount, 0);

        const expenses = this.transactions.filter(t => t.type === 'expense')
            .reduce((s, t) => s + t.amount, 0);

        const balance = income - expenses;

        document.getElementById('income').textContent = `$${income.toFixed(2)}`;
        document.getElementById('expenses').textContent = `$${expenses.toFixed(2)}`;
        document.getElementById('balance').textContent = `$${balance.toFixed(2)}`;

        document.getElementById('balance').className =
            balance >= 0 ? 'positive' : 'negative';
    }

    initCharts() {
        this.updateCategoryChart();
        this.updateMonthlyChart();
    }

    updateCharts() {
        this.updateCategoryChart();
        this.updateMonthlyChart();
    }

    updateCategoryChart() {
        const ctx = document.getElementById('category-chart').getContext('2d');
        const data = this.getCategoryData();

        if (this.categoryChart) this.categoryChart.destroy();

        this.categoryChart = new Chart(ctx, {
            type: 'doughnut',
            data: {
                labels: data.labels,
                datasets: [{ data: data.data }]
            },
            options: {
                plugins: {
                    title: { display: true, text: 'Expenses by Category' },
                    legend: { position: 'bottom' }
                }
            }
        });
    }

    // 📊 INCOME & EXPENSE ANALYSIS BAR GRAPH
    updateMonthlyChart() {
        const ctx = document.getElementById('monthly-chart').getContext('2d');
        const data = this.getMonthlyData();

        if (this.monthlyChart) this.monthlyChart.destroy();

        this.monthlyChart = new Chart(ctx, {
            type: 'bar',
            data: {
                labels: data.labels,
                datasets: [
                    {
                        label: 'Income',
                        data: data.income,
                        backgroundColor: '#4CAF50'
                    },
                    {
                        label: 'Expenses',
                        data: data.expenses,
                        backgroundColor: '#F44336'
                    }
                ]
            },
            options: {
                responsive: true,
                plugins: {
                    legend: { position: 'top' },
                    title: {
                        display: true,
                        text: 'Monthly Income vs Expense Analysis'
                    }
                },
                scales: {
                    y: {
                        beginAtZero: true,
                        title: {
                            display: true,
                            text: 'Amount ($)'
                        }
                    },
                    x: {
                        title: {
                            display: true,
                            text: 'Month'
                        }
                    }
                }
            }
        });
    }

    getCategoryData() {
        const totals = {};
        this.transactions
            .filter(t => t.type === 'expense')
            .forEach(t => totals[t.category] = (totals[t.category] || 0) + t.amount);

        return {
            labels: Object.keys(totals).map(c => this.capitalizeFirst(c)),
            data: Object.values(totals)
        };
    }

    getMonthlyData() {
        const result = { labels: [], income: [], expenses: [] };
        const now = new Date();

        for (let i = 5; i >= 0; i--) {
            const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
            result.labels.push(d.toLocaleDateString('en-US', { month: 'short', year: 'numeric' }));

            const start = new Date(d.getFullYear(), d.getMonth(), 1);
            const end = new Date(d.getFullYear(), d.getMonth() + 1, 0);

            const tx = this.transactions.filter(t => {
                const td = new Date(t.date);
                return td >= start && td <= end;
            });

            result.income.push(tx.filter(t => t.type === 'income')
                .reduce((s, t) => s + t.amount, 0));

            result.expenses.push(tx.filter(t => t.type === 'expense')
                .reduce((s, t) => s + t.amount, 0));
        }
        return result;
    }

    resetForm() {
        document.getElementById('transaction-form').reset();
        this.setDefaultDate();
        document.querySelector('input[value="expense"]').checked = true;
    }

    showNotification(msg, type) {
        const div = document.createElement('div');
        div.className = `notification ${type}`;
        div.textContent = msg;
        document.body.appendChild(div);
        setTimeout(() => div.remove(), 3000);
    }

    showExpenseAlert(t) {
        this.showNotification(
            `🔔 Expense Alert: $${t.amount.toFixed(2)} spent on ${this.capitalizeFirst(t.category)}`,
            'warning'
        );
    }

    getCategoryIcon(c) {
        return {
            food:'🍔', transport:'🚗', shopping:'🛍️', entertainment:'🎬',
            bills:'📄', healthcare:'🏥', education:'📚', salary:'💼',
            freelance:'💻', investment:'📈', other:'📦'
        }[c] || '📦';
    }

    capitalizeFirst(s) {
        return s.charAt(0).toUpperCase() + s.slice(1);
    }

    formatDate(d) {
        return new Date(d).toLocaleDateString('en-US', {
            month: 'short', day: 'numeric', year: 'numeric'
        });
    }

    escapeHtml(t) {
        const d = document.createElement('div');
        d.textContent = t;
        return d.innerHTML;
    }
}

// 🚀 Start App
const tracker = new ExpenseTracker();
