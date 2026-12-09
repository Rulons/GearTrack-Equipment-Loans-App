
/**
 * Data access service for equipment and loan records.
 * @module dataService
 */

const STORAGE_KEYS = {
    EQUIPMENT: 'geartrack_equipment',
    LOANS: 'geartrack_loans'
};

/**
 * @typedef {Object} Equipment
 * @property {string} id
 * @property {string} name
 * @property {string} category
 * @property {'available'|'loaned'} status
 */

/**
 * @typedef {Object} Loan
 * @property {string} id
 * @property {string} equipmentId
 * @property {string} borrowerName
 * @property {string} borrowerEmail
 * @property {string} dueDate
 * @property {'active'|'returned'} status
 */

/**
 * @typedef {Object} NewLoanData
 * @property {string} equipmentId
 * @property {string} borrowerName
 * @property {string} borrowerEmail
 * @property {string} dueDate
 */

/**
 * Initial equipment records.
 * @type {Equipment[]}
 */
const initialEquipment = [
    {
        id: 'EQ-101',
        name: 'Canon EOS R6',
        category: 'Cameras',
        status: 'available'
    },
    {
        id: 'EQ-102',
        name: 'Sony FX3',
        category: 'Cameras',
        status: 'loaned'
    },
    {
        id: 'EQ-103',
        name: 'Manfrotto Tripod',
        category: 'Accessories',
        status: 'available'
    },
    {
        id: 'EQ-104',
        name: 'MacBook Pro 16"',
        category: 'Laptops',
        status: 'available'
    }
];

/**
 * Initial loan records.
 * @type {Loan[]}
 */
const initialLoans = [
    {
        id: 'LN-501',
        equipmentId: 'EQ-102',
        borrowerName: 'Alex Root',
        borrowerEmail: 'alexroot@college.ac.uk',
        dueDate: '2026-08-15',
        status: 'active'
    }
];

/**
 * Add sample records when storage is empty.
 */
function seedInitialData() {
    if (!localStorage.getItem(STORAGE_KEYS.EQUIPMENT)) {
        localStorage.setItem(
            STORAGE_KEYS.EQUIPMENT,
            JSON.stringify(initialEquipment)
        );
    }

    if (!localStorage.getItem(STORAGE_KEYS.LOANS)) {
        localStorage.setItem(
            STORAGE_KEYS.LOANS,
            JSON.stringify(initialLoans)
        );
    }
}

seedInitialData();

/**
 * Return the current local date in YYYY-MM-DD format.
 */
function getTodayDate() {
    const today = new Date();

    const year = today.getFullYear();
    const month = String(today.getMonth() + 1).padStart(2, '0');
    const day = String(today.getDate()).padStart(2, '0');

    return `${year}-${month}-${day}`;
}

/**
 * All data retrieval and persistence operations.
 */
export const dataService = {

    /**
     * Retrieve equipment records.
     * @returns {Promise<Equipment[]>}
     */
    async getEquipment() {
        const data = localStorage.getItem(STORAGE_KEYS.EQUIPMENT);
        return JSON.parse(data) || [];
    },

    /**
     * Retrieve loan records.
     * @returns {Promise<Loan[]>}
     */
    async getLoans() {
        const data = localStorage.getItem(STORAGE_KEYS.LOANS);
        return JSON.parse(data) || [];
    },

    /**
     * GT-101: Create a new equipment loan.
     *
     * @param {NewLoanData} loanData
     * @returns {Promise<Loan>}
     */
    async saveLoan(loanData) {
        const equipment = await this.getEquipment();

        const item = equipment.find(
            equipmentItem => equipmentItem.id === loanData.equipmentId
        );

        if (!item) {
            throw new Error('Equipment could not be found.');
        }

        if (item.status !== 'available') {
            throw new Error('This equipment is already loaned.');
        }

        const loans = await this.getLoans();

        const newLoan = {
            ...loanData,
            id: `LN-${crypto.randomUUID()}`,
            status: 'active'
        };

        loans.push(newLoan);
        item.status = 'loaned';

        localStorage.setItem(
            STORAGE_KEYS.LOANS,
            JSON.stringify(loans)
        );

        localStorage.setItem(
            STORAGE_KEYS.EQUIPMENT,
            JSON.stringify(equipment)
        );

        return newLoan;
    },

    /**
     * GT-104: Return loaned equipment.
     *
     * @param {string} loanId
     * @returns {Promise<Loan>}
     */
    async returnLoan(loanId) {
        const loans = await this.getLoans();
        const equipment = await this.getEquipment();

        const loan = loans.find(
            currentLoan => currentLoan.id === loanId
        );

        if (!loan) {
            throw new Error('Loan could not be found.');
        }

        if (loan.status !== 'active') {
            throw new Error('This loan has already been returned.');
        }

        const item = equipment.find(
            equipmentItem => equipmentItem.id === loan.equipmentId
        );

        if (!item) {
            throw new Error(
                'Equipment associated with this loan was not found.'
            );
        }

        loan.status = 'returned';
        item.status = 'available';

        localStorage.setItem(
            STORAGE_KEYS.LOANS,
            JSON.stringify(loans)
        );

        localStorage.setItem(
            STORAGE_KEYS.EQUIPMENT,
            JSON.stringify(equipment)
        );

        return loan;
    },

    /**
     * GT-107: Calculate department usage statistics.
     *
     * @returns {Promise<Object>}
     */
    async getStats() {
        const equipment = await this.getEquipment();
        const loans = await this.getLoans();

        const totalItems = equipment.length;

        const loanedItems = equipment.filter(
            item => item.status === 'loaned'
        ).length;

        const currentlyLoanedPercentage = totalItems === 0
            ? 0
            : Math.round((loanedItems / totalItems) * 100);

        const today = getTodayDate();

        const overdueItems = loans.filter(loan => {
            return loan.status === 'active' &&
                typeof loan.dueDate === 'string' &&
                /^\d{4}-\d{2}-\d{2}$/.test(loan.dueDate) &&
                loan.dueDate < today;
        }).length;

        return {
            totalItems,
            currentlyLoanedPercentage,
            overdueItems
        };
    }
};
