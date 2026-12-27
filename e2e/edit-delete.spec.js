
const { test, expect } = require('@playwright/test');
const fs = require('fs').promises;
const path = require('path');

const TASKS_FILE = path.join(__dirname, '../utils/tasks.json');

const testTasks = [
    {
        id: 'e2e-edit-001',
        title: 'Original Task',
        description: 'Original description',
        category: 'Development',
        priority: 'Medium',
        status: 'Pending',
        deadline: '2099-12-31',
        createdAt: '2026-01-01'
    },
    {
        id: 'e2e-edit-002',
        title: 'Second Task',
        description: 'Another task',
        category: 'School',
        priority: 'Low',
        status: 'In Progress',
        deadline: '2099-12-30',
        createdAt: '2026-01-02'
    }
];

let originalFile;
let fileExisted = false;

test.beforeAll(async () => {
    try {
        originalFile = await fs.readFile(TASKS_FILE, 'utf8');
        fileExisted = true;
    } catch (error) {
        if (error.code !== 'ENOENT') throw error;
    }
});

test.beforeEach(async ({ page }) => {
    // Reset test data before every test
    await fs.writeFile(TASKS_FILE, JSON.stringify(testTasks, null, 2));

    // Accept browser alerts so they do not block the tests
    //page.on('dialog', dialog => dialog.accept());

    await page.goto('/');

    // Wait for the task table to load
    await expect(
        page.locator('#tableContent tr').filter({ hasText: 'Original Task' })
    ).toBeVisible();
});

test.afterAll(async () => {
    // Restore the original task data
    if (fileExisted) {
        await fs.writeFile(TASKS_FILE, originalFile);
    } else {
        await fs.rm(TASKS_FILE, { force: true });
    }
});

test.describe('Edit Task UI Tests', () => {

    test('should open edit modal with existing task details', async ({ page }) => {
        const row = page.locator('#tableContent tr')
            .filter({ hasText: 'Original Task' });

        await row.getByRole('button', { name: 'Edit' }).click();

        await expect(page.locator('#editTaskModal')).toBeVisible();

        await expect(page.locator('#editTitle'))
            .toHaveValue('Original Task');

        await expect(page.locator('#editDescription'))
            .toHaveValue('Original description');

        await expect(page.locator('#editCategory'))
            .toHaveValue('Development');

        await expect(page.locator('#editPriority'))
            .toHaveValue('Medium');

        await expect(page.locator('#editStatus'))
            .toHaveValue('Pending');

        await expect(page.locator('#editDeadline'))
            .toHaveValue('2099-12-31');
    });

    test('should update an existing task successfully', async ({ page }) => {
        const row = page.locator('#tableContent tr')
            .filter({ hasText: 'Original Task' });

        await row.getByRole('button', { name: 'Edit' }).click();

        await page.locator('#editTitle').fill('Updated Task');
        await page.locator('#editDescription').fill('Updated description');
        await page.locator('#editCategory').selectOption('School');
        await page.locator('#editPriority').selectOption('High');
        await page.locator('#editStatus').selectOption('Completed');
        await page.locator('#editDeadline').fill('2099-11-30');

        const responsePromise = page.waitForResponse(response =>
            response.url().includes('/edit-task/e2e-edit-001') &&
            response.request().method() === 'PUT'
        );

        await page.locator('#updateButton').click();

        const response = await responsePromise;
        expect(response.status()).toBe(200);

        await expect(
            page.locator('#tableContent tr').filter({ hasText: 'Updated Task' })
        ).toBeVisible();

        await expect(
            page.locator('#tableContent tr').filter({ hasText: 'Original Task' })
        ).toHaveCount(0);
    });

    test('should show an alert when required fields are empty', async ({ page }) => {
        const row = page.locator('#tableContent tr')
            .filter({ hasText: 'Original Task' });

        await row.getByRole('button', { name: 'Edit' }).click();

        await page.locator('#editTitle').fill('');

        const dialogPromise = page.waitForEvent('dialog').then(async dialog => {
            const message = dialog.message();
            await dialog.accept();
            return message;
        });

        await page.locator('#updateButton').click();

        const message = await dialogPromise;
        expect(message).toBe('All fields are required!');

        await expect(page.locator('#editTaskModal')).toBeVisible();

        await expect(
            page.locator('#tableContent tr').filter({ hasText: 'Original Task' })
        ).toBeVisible();
    });

    test('should reject a changed deadline in the past', async ({ page }) => {
        const row = page.locator('#tableContent tr')
            .filter({ hasText: 'Original Task' });

        await row.getByRole('button', { name: 'Edit' }).click();

        await page.locator('#editDeadline').fill('2000-01-01');

        const dialogPromise = page.waitForEvent('dialog').then(async dialog => {
            const message = dialog.message();
            await dialog.accept();
            return message;
        });

        await page.locator('#updateButton').click();

        const message = await dialogPromise;
        expect(message).toBe('Deadline cannot be earlier than today!');

        await expect(page.locator('#editTaskModal')).toBeVisible();
    });
});

test.describe('Delete Task UI Tests', () => {

    test('should open delete confirmation modal with the selected task name', async ({ page }) => {
        const row = page.locator('#tableContent tr')
            .filter({ hasText: 'Original Task' });

        await row.getByRole('button', { name: 'Delete' }).click();

        await expect(page.locator('#deleteTaskModal')).toBeVisible();

        await expect(page.locator('#deleteTaskName'))
            .toHaveText('Original Task');
    });

    test('should cancel deletion and keep the task', async ({ page }) => {
        const row = page.locator('#tableContent tr')
            .filter({ hasText: 'Original Task' });

        await row.getByRole('button', { name: 'Delete' }).click();

        await page.locator('#deleteTaskModal')
            .getByRole('button', { name: 'Cancel' }).click();

        await expect(page.locator('#deleteTaskModal')).toBeHidden();

        await expect(
            page.locator('#tableContent tr').filter({ hasText: 'Original Task' })
        ).toBeVisible();
    });

    test('should delete the selected task successfully', async ({ page }) => {
        const row = page.locator('#tableContent tr')
            .filter({ hasText: 'Original Task' });

        await row.getByRole('button', { name: 'Delete' }).click();

        const responsePromise = page.waitForResponse(response =>
            response.url().includes('/delete-task/e2e-edit-001') &&
            response.request().method() === 'DELETE'
        );

        await page.locator('#confirmDeleteButton').click();

        const response = await responsePromise;
        expect(response.status()).toBe(200);

        await expect(
            page.locator('#tableContent tr').filter({ hasText: 'Original Task' })
        ).toHaveCount(0);

        // Confirm that the other task was not deleted
        await expect(
            page.locator('#tableContent tr').filter({ hasText: 'Second Task' })
        ).toBeVisible();
    });
});
