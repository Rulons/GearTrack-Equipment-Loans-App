
/**
 * Application entry point for rendering equipment and loan data.
 * @module app
 */

import { dataService } from './dataService.js';

window.addEventListener('DOMContentLoaded', start);

/**
 * Initialise the application.
 */
function start() {
    setupCategoryFilter();
    setupCheckoutModal();

    renderEquipmentList();
    renderActiveLoans();
}

/**
 * Create an HTML element containing safe text.
 *
 * @param {string} tagName - HTML element to create.
 * @param {string} content - Text to display.
 * @param {string} className - Optional CSS class.
 * @returns {HTMLElement}
 */
function createTextElement(tagName, content, className = '') {
    const element = document.createElement(tagName);

    element.textContent = String(content ?? '');

    if (className) {
        element.className = className;
    }

    return element;
}

/**
 * GT-102: Generate category options using equipment data.
 */
async function setupCategoryFilter() {
    const select = document.getElementById('category-select');
    const equipment = await dataService.getEquipment();

    const categories = [...new Set(
        equipment.map(item => item.category)
    )].sort();

    select.replaceChildren(
        new Option('All Categories', 'all')
    );

    categories.forEach(category => {
        const option = document.createElement('option');

        option.value = category;
        option.textContent = category;

        select.appendChild(option);
    });

    select.addEventListener('change', () => {
        renderEquipmentList();
    });
}

/**
 * Render equipment cards with category filtering
 * and checkout functionality.
 */
async function renderEquipmentList() {
    const container = document.getElementById('equipment-list');
    const select = document.getElementById('category-select');

    const items = await dataService.getEquipment();
    const selectedCategory = select.value;

    const filteredItems = selectedCategory === 'all'
        ? items
        : items.filter(item => item.category === selectedCategory);

    container.replaceChildren();

    if (filteredItems.length === 0) {
        const message = createTextElement(
            'li',
            'No equipment found in this category.'
        );

        container.appendChild(message);
        return;
    }

    filteredItems.forEach(item => {
        const card = document.createElement('li');
        card.classList.add('equipment-card');

        if (item.status === 'available') {
            card.classList.add('status-available');
        } else if (item.status === 'loaned') {
            card.classList.add('status-loaned');
        }

        const heading = createTextElement('h3', item.name);

        const category = createTextElement(
            'span',
            item.category,
            'badge'
        );

        const status = createTextElement(
            'p',
            `Status: ${item.status}`
        );

        card.append(heading, category, status);

        if (item.status === 'available') {
            const checkoutButton = document.createElement('button');

            checkoutButton.type = 'button';
            checkoutButton.classList.add('btn');
            checkoutButton.textContent = 'Checkout';

            checkoutButton.addEventListener('click', () => {
                openCheckoutModal(item);
            });

            card.appendChild(checkoutButton);
        }

        container.appendChild(card);
    });
}

/**
 * Render active loan records.
 * GT-104: Add a return button to each active loan.
 */
async function renderActiveLoans() {
    const container = document.getElementById('active-loans-list');

    const loans = await dataService.getLoans();
    const equipment = await dataService.getEquipment();

    const activeLoans = loans.filter(
        loan => loan.status === 'active'
    );

    container.replaceChildren();

    if (activeLoans.length === 0) {
        const message = createTextElement(
            'p',
            'No active loans.'
        );

        container.appendChild(message);
        return;
    }

    activeLoans.forEach(loan => {
        const item = equipment.find(
            equipmentItem => equipmentItem.id === loan.equipmentId
        );

        const card = document.createElement('div');
        card.classList.add('loan-card');

        card.dataset.loanId = loan.id;

        const heading = createTextElement(
            'h4',
            item ? item.name : 'Unknown Equipment'
        );

        const borrower = createTextElement(
            'p',
            `Borrower: ${loan.borrowerName} (${loan.borrowerEmail})`
        );

        const dueDate = createTextElement(
            'p',
            `Due Date: ${loan.dueDate}`
        );

        // GT-104: Return button
        const returnButton = document.createElement('button');

        returnButton.type = 'button';
        returnButton.classList.add('btn', 'btn-secondary');
        returnButton.textContent = 'Mark Returned';

        returnButton.addEventListener('click', async () => {
            returnButton.disabled = true;

            try {
                await dataService.returnLoan(loan.id);

                await Promise.all([
                    renderEquipmentList(),
                    renderActiveLoans()
                ]);

            } catch (error) {
                console.error('Return failed:', error);

                const errorMessage = createTextElement(
                    'p',
                    'Unable to return equipment. Please try again.'
                );

                errorMessage.setAttribute('role', 'alert');
                card.appendChild(errorMessage);
                returnButton.disabled = false;
            }
        });

        card.append(
            heading,
            borrower,
            dueDate,
            returnButton
        );

        container.appendChild(card);
    });
}

/**
 * GT-101: Open the checkout form for selected equipment.
 *
 * @param {Object} item - Selected equipment item.
 */
function openCheckoutModal(item) {
    const modal = document.getElementById('checkout-modal');
    const form = document.getElementById('checkout-form');

    form.reset();

    document.getElementById('equipment-id').value = item.id;

    document.getElementById('checkout-equipment-name').textContent =
        `Equipment: ${item.name}`;

    const today = new Date();

    const localToday = [
        today.getFullYear(),
        String(today.getMonth() + 1).padStart(2, '0'),
        String(today.getDate()).padStart(2, '0')
    ].join('-');

    document.getElementById('return-date').min = localToday;

    document.getElementById('checkout-error').hidden = true;

    modal.showModal();
}

/**
 * GT-101: Handle checkout form events and submissions.
 */
function setupCheckoutModal() {
    const modal = document.getElementById('checkout-modal');
    const form = document.getElementById('checkout-form');
    const cancelButton = document.getElementById('cancel-checkout');
    const errorMessage = document.getElementById('checkout-error');

    const submitButton = form.querySelector(
        'button[type="submit"]'
    );

    cancelButton.addEventListener('click', () => {
        modal.close();
    });

    form.addEventListener('submit', async event => {
        event.preventDefault();

        const loanData = {
            equipmentId: document.getElementById('equipment-id').value,
            borrowerName: document.getElementById('borrower-name').value.trim(),
            borrowerEmail: document.getElementById('borrower-email').value.trim(),
            dueDate: document.getElementById('return-date').value
        };

        if (!loanData.borrowerName ||
            !loanData.borrowerEmail ||
            !loanData.dueDate) {

            errorMessage.textContent = 'Please complete all fields.';
            errorMessage.hidden = false;
            return;
        }

        submitButton.disabled = true;
        errorMessage.hidden = true;

        try {
            await dataService.saveLoan(loanData);

            modal.close();

            await Promise.all([
                renderEquipmentList(),
                renderActiveLoans()
            ]);

        } catch (error) {
            errorMessage.textContent = error.message;
            errorMessage.hidden = false;

            console.error('Checkout failed:', error);

        } finally {
            submitButton.disabled = false;
        }
    });
}
