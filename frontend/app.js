// Переключение вкладок
const catalogTab = document.getElementById('catalog-tab');
const bookingsTab = document.getElementById('bookings-tab');
const showCatalogBtn = document.getElementById('show-catalog-btn');
const showBookingsBtn = document.getElementById('show-bookings-btn');

showCatalogBtn.addEventListener('click', () => {
    catalogTab.classList.remove('hidden');
    bookingsTab.classList.add('hidden');
    showCatalogBtn.classList.add('active');
    showBookingsBtn.classList.remove('active');
});

showBookingsBtn.addEventListener('click', () => {
    catalogTab.classList.add('hidden');
    bookingsTab.classList.remove('hidden');
    showCatalogBtn.classList.remove('active');
    showBookingsBtn.classList.add('active');
    loadMyBookings(); // Загружаем брони при переходе
});


// --- ЛОГИКА КАТАЛОГА ---
let allResources = [];

async function loadCategories() {
    try {
        const response = await fetch('/api/categories/');
        const categories = await response.json();
        const filtersContainer = document.getElementById('category-filters');
        
        // Очищаем старые категории кроме кнопки "Все"
        filtersContainer.innerHTML = '<button class="filter-btn active" data-category="all">Все</button>';
        document.querySelector('[data-category="all"]').addEventListener('click', (e) => {
            handleCategoryFilter(e, 'all');
        });

        categories.forEach(cat => {
            const btn = document.createElement('button');
            btn.className = 'filter-btn';
            btn.dataset.category = cat.id;
            btn.innerText = cat.name;
            btn.addEventListener('click', (e) => handleCategoryFilter(e, cat.id));
            filtersContainer.appendChild(btn);
        });
    } catch (err) {
        console.error("Ошибка при загрузке категорий:", err);
    }
}

async function loadResources() {
    try {
        const response = await fetch('/api/resources/');
        allResources = await response.json();
        renderResources(allResources);
    } catch (err) {
        console.error("Ошибка при загрузке объектов:", err);
    }
}

function renderResources(resources) {
    const grid = document.getElementById('resources-grid');
    grid.innerHTML = '';

    if (resources.length === 0) {
        grid.innerHTML = '<p style="grid-column: 1/-1; text-align:center; color:#666;">Объекты не найдены</p>';
        return;
    }

    resources.forEach(res => {
        const card = document.createElement('div');
        card.className = 'resource-card';
        card.innerHTML = `
            <div>
                <span class="resource-badge">${res.category.name}</span>
                <h4>${res.name}</h4>
                <p class="resource-desc">${res.description || 'Описание отсутствует'}</p>
                <p class="resource-qty">Доступно единиц: ${res.quantity}</p>
            </div>
            <button class="book-btn" onclick="openBookingModal(${res.id}, '${res.name}')">Забронировать</button>
        `;
        grid.appendChild(card);
    });
}

function handleCategoryFilter(event, categoryId) {
    document.querySelectorAll('.filter-btn').forEach(btn => btn.classList.remove('active'));
    event.target.classList.add('active');

    if (categoryId === 'all') {
        renderResources(allResources);
    } else {
        const filtered = allResources.filter(res => res.category.id === categoryId);
        renderResources(filtered);
    }
}

document.getElementById('search-input').addEventListener('input', (e) => {
    const query = e.target.value.toLowerCase();
    document.querySelectorAll('.filter-btn').forEach(btn => btn.classList.remove('active'));
    document.querySelector('[data-category="all"]').classList.add('active');

    const filtered = allResources.filter(res => 
        res.name.toLowerCase().includes(query) || 
        (res.description && res.description.toLowerCase().includes(query))
    );
    renderResources(filtered);
});


// --- ЛОГИКА БРОНИРОВАНИЯ (МОДАЛЬНОЕ ОКНО) ---

const bookingModal = document.getElementById('booking-modal');
const bookingForm = document.getElementById('booking-form');
const closeModalBtn = document.getElementById('close-modal-btn');
const modalResourceName = document.getElementById('modal-resource-name');
const modalResourceId = document.getElementById('modal-resource-id');
const bookingErrorMsg = document.getElementById('booking-error');

// Функция открытия окна
window.openBookingModal = function(resourceId, resourceName) {
    modalResourceName.innerText = resourceName;
    modalResourceId.value = resourceId;
    
    // Ставим сегодняшнюю дату как минимальную, чтобы нельзя было бронить прошлое
    const today = new Date().toISOString().split('T')[0];
    document.getElementById('booking-date').min = today;
    document.getElementById('booking-date').value = today;

    bookingErrorMsg.innerText = '';
    bookingModal.classList.remove('hidden');
}

// Закрытие окна
closeModalBtn.addEventListener('click', () => {
    bookingModal.classList.add('hidden');
});

window.addEventListener('click', (e) => {
    if (e.target === bookingModal) {
        bookingModal.classList.add('hidden');
    }
});

// Отправка формы бронирования на Backend
bookingForm.addEventListener('submit', async (e) => {
    e.preventDefault();

    const resourceId = modalResourceId.value;
    const date = document.getElementById('booking-date').value;
    const start_time = document.getElementById('booking-start').value;
    const end_time = document.getElementById('booking-end').value;
    const comment = document.getElementById('booking-comment').value;
    const token = localStorage.getItem('token');

    try {
        const response = await fetch('/api/bookings/', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Token ${token}` // Авторизация по токену!
            },
            body: JSON.stringify({
                resource: resourceId,
                date: date,
                start_time: start_time,
                end_time: end_time,
                comment: comment
            })
        });

        const data = await response.json();

        if (response.ok) {
            // Очищаем форму и закрываем окно
            bookingForm.reset();
            bookingModal.classList.add('hidden');
            
            // Переключаемся на вкладку "Мои бронирования" и обновляем список
            showBookingsBtn.click();
        } else {
            // Форматируем ошибки валидации бэкенда (из нашего serializers.py)
            let errorText = 'Ошибка бронирования.';
            if (data.time) errorText = data.time;
            else if (data.error) errorText = data.error;
            else if (data.non_field_errors) errorText = data.non_field_errors.join(' ');
            
            bookingErrorMsg.innerText = errorText;
        }
    } catch (err) {
        bookingErrorMsg.innerText = 'Ошибка сети при попытке забронировать.';
    }
});


// --- ЛОГИКА ОТОБРАЖЕНИЯ И ОТМЕНЫ СВОИХ БРОНИРОВАНИЙ ---

async function loadMyBookings() {
    const token = localStorage.getItem('token');
    const bookingsList = document.getElementById('my-bookings-list');

    try {
        const response = await fetch('/api/bookings/', {
            headers: { 'Authorization': `Token ${token}` }
        });
        const bookings = await response.json();

        if (bookings.length === 0) {
            bookingsList.innerHTML = '<p style="text-align:center; color:#666; margin-top:20px;">У вас пока нет активных бронирований</p>';
            return;
        }

        let html = `
            <table class="bookings-table">
                <thead>
                    <tr>
                        <th>ID</th>
                        <th>Объект</th>
                        <th>Дата</th>
                        <th>Время</th>
                        <th>Статус</th>
                        <th>Действие</th>
                    </tr>
                </thead>
                <tbody>
        `;

        bookings.forEach(b => {
            // Перевод статусов на русский язык для красивого UI
            const statusTranslations = {
                'pending': { text: 'На рассмотрении', class: 'status-pending' },
                'approved': { text: 'Подтверждено', class: 'status-approved' },
                'rejected': { text: 'Отклонено', class: 'status-rejected' },
                'cancelled': { text: 'Отменено', class: 'status-cancelled' },
                'completed': { text: 'Завершено', class: 'status-completed' },
            };
            const statusInfo = statusTranslations[b.status] || { text: b.status, class: '' };

            // Кнопка отмены активна только если заявка на рассмотрении или подтверждена
            const canCancel = b.status === 'pending' || b.status === 'approved';
            const actionCell = canCancel 
                ? `<button class="cancel-btn" onclick="cancelBooking(${b.id})">Отменить</button>` 
                : '<span style="color:#aaa;">-</span>';

            html += `
                <tr>
                    <td>${b.id}</td>
                    <td><strong>${b.resource_detail.name}</strong><br><small style="color:#666;">${b.comment || ''}</small></td>
                    <td>${b.date}</td>
                    <td>${b.start_time.substring(0, 5)} - ${b.end_time.substring(0, 5)}</td>
                    <td><span class="status-badge ${statusInfo.class}">${statusInfo.text}</span></td>
                    <td>${actionCell}</td>
                </tr>
            `;
        });

        html += '</tbody></table>';
        bookingsList.innerHTML = html;

    } catch (err) {
        bookingsList.innerHTML = '<p class="error-msg">Не удалось загрузить историю бронирований.</p>';
    }
}

// Логика отмены бронирования (удаление записи)
window.cancelBooking = async function(bookingId) {
    if (!confirm('Вы уверены, что хотите отменить эту заявку?')) return;

    const token = localStorage.getItem('token');
    try {
        const response = await fetch(`/api/bookings/${bookingId}/`, {
            method: 'DELETE', // DELETE запрос в Django ViewSet удалит запись
            headers: { 'Authorization': `Token ${token}` }
        });

        if (response.status === 204) {
            // Успешно удалено, обновляем список
            loadMyBookings();
        } else {
            alert('Не удалось отменить бронирование.');
        }
    } catch (err) {
        alert('Ошибка при попытке отменить бронирование.');
    }
}


// --- СТАНДАРТНАЯ АВТОРИЗАЦИЯ И СТАРТ ---

const loginSection = document.getElementById('login-section');
const registerSection = document.getElementById('register-section');
const dashboardSection = document.getElementById('dashboard-section');

const loginForm = document.getElementById('login-form');
const registerForm = document.getElementById('register-form');
const logoutBtn = document.getElementById('logout-btn');

const welcomeMsg = document.getElementById('welcome-msg');
const loginErrorMsg = document.getElementById('login-error');
const registerErrorMsg = document.getElementById('register-error');

// Ссылки переключения
document.getElementById('show-register').addEventListener('click', (e) => {
    e.preventDefault();
    loginSection.classList.add('hidden');
    registerSection.classList.remove('hidden');
});

document.getElementById('show-login').addEventListener('click', (e) => {
    e.preventDefault();
    registerSection.classList.add('hidden');
    loginSection.classList.remove('hidden');
});

// Проверка сессии при старте
function checkAuth() {
    const token = localStorage.getItem('token');
    const role = localStorage.getItem('role');

    if (token) {
        loginSection.classList.add('hidden');
        registerSection.classList.add('hidden');
        dashboardSection.classList.remove('hidden');
        welcomeMsg.innerText = `Панель управления (${role})`;
        
        loadCategories();
        loadResources();
    } else {
        loginSection.classList.remove('hidden');
        dashboardSection.classList.add('hidden');
    }
}

// Форма логина
loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const username = document.getElementById('username').value;
    const password = document.getElementById('password').value;

    try {
        const response = await fetch('/api/auth/login/', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, password })
        });
        const data = await response.json();
        
        if (response.ok) {
            localStorage.setItem('token', data.token);
            localStorage.setItem('role', data.role);
            loginErrorMsg.innerText = '';
            checkAuth();
        } else {
            loginErrorMsg.innerText = data.error || 'Ошибка входа';
        }
    } catch (error) {
        loginErrorMsg.innerText = 'Ошибка соединения';
    }
});

// Форма регистрации
registerForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const username = document.getElementById('reg-username').value;
    const email = document.getElementById('reg-email').value;
    const password = document.getElementById('reg-password').value;

    try {
        const response = await fetch('/api/auth/register/', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, email, password })
        });
        const data = await response.json();
        
        if (response.ok) {
            localStorage.setItem('token', data.token);
            localStorage.setItem('role', data.role);
            registerErrorMsg.innerText = '';
            checkAuth();
        } else {
            let errorText = 'Ошибка регистрации';
            if (data.username) errorText = `Логин: ${data.username[0]}`;
            registerErrorMsg.innerText = errorText;
        }
    } catch (error) {
        registerErrorMsg.innerText = 'Ошибка соединения';
    }
});

// Выход
logoutBtn.addEventListener('click', () => {
    localStorage.removeItem('token');
    localStorage.removeItem('role');
    checkAuth();
});

checkAuth();