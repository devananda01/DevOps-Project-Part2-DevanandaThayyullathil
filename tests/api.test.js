
process.env.NODE_ENV = "test";

const request = require("supertest");
const fs = require("fs").promises;
const path = require("path");

const { app } = require("../index");

const TASKS_FILE = path.join(__dirname, "../utils/tasks.json");

describe("Edit Task and Delete Task API Tests", () => {
    let originalData;
    let fileOriginallyExisted;

    const mockTasks = [
        {
            id: 1,
            title: "Original Task",
            description: "Original Description",
            category: "School",
            priority: "Medium",
            status: "Pending",
            deadline: "2027-12-30",
            createdAt: "2026-01-01"
        },
        {
            id: 2,
            title: "Another Task",
            description: "Another Description",
            category: "Personal",
            priority: "Low",
            status: "In Progress",
            deadline: "2027-12-31",
            createdAt: "2026-01-02"
        }
    ];

    const validUpdate = {
        title: "Updated Task",
        description: "Updated Description",
        category: "Development",
        priority: "High",
        status: "Completed",
        deadline: "2027-12-30"
    };

    // Preserve the original tasks.json before testing
    beforeAll(async () => {
        try {
            originalData = await fs.readFile(TASKS_FILE, "utf8");
            fileOriginallyExisted = true;
        } catch (error) {
            if (error.code === "ENOENT") {
                fileOriginallyExisted = false;
            } else {
                throw error;
            }
        }
    });

    // Reset test data before every test
    beforeEach(async () => {
        await fs.writeFile(
            TASKS_FILE,
            JSON.stringify(mockTasks, null, 2),
            "utf8"
        );
    });

    // Restore original data after all tests
    afterAll(async () => {
        if (fileOriginallyExisted) {
            await fs.writeFile(TASKS_FILE, originalData, "utf8");
        } else {
            await fs.rm(TASKS_FILE, { force: true });
        }
    });

    // ==========================================
    // PUT /edit-task/:id
    // ==========================================

    describe("PUT /edit-task/:id", () => {

        test("should update an existing task successfully", async () => {
            const res = await request(app)
                .put("/edit-task/1")
                .send(validUpdate);

            expect(res.status).toBe(200);
            expect(res.body.message).toBe(
                "Task updated successfully!"
            );

            expect(res.body.task.title).toBe("Updated Task");
            expect(res.body.task.priority).toBe("High");
            expect(res.body.task.status).toBe("Completed");
        });

        test("should return 404 when the task does not exist", async () => {
            const res = await request(app)
                .put("/edit-task/999")
                .send(validUpdate);

            expect(res.status).toBe(404);
            expect(res.body.message).toBe("Task not found.");
        });

        test("should return 400 when required fields are missing", async () => {
            const invalidUpdate = {
                ...validUpdate,
                title: ""
            };

            const res = await request(app)
                .put("/edit-task/1")
                .send(invalidUpdate);

            expect(res.status).toBe(400);
            expect(res.body.message).toBe(
                "All fields are required."
            );
        });

        test("should return 400 when priority is invalid", async () => {
            const invalidUpdate = {
                ...validUpdate,
                priority: "Urgent"
            };

            const res = await request(app)
                .put("/edit-task/1")
                .send(invalidUpdate);

            expect(res.status).toBe(400);
            expect(res.body.message).toContain(
                "Invalid priority"
            );
        });

        test("should return 400 when task title already exists", async () => {
            const invalidUpdate = {
                ...validUpdate,
                title: "Another Task"
            };

            const res = await request(app)
                .put("/edit-task/1")
                .send(invalidUpdate);

            expect(res.status).toBe(400);
            expect(res.body.message).toContain(
                "already exists"
            );
        });

    });

    // ==========================================
    // DELETE /delete-task/:id
    // ==========================================

    describe("DELETE /delete-task/:id", () => {

        test("should delete an existing task successfully", async () => {
            const res = await request(app)
                .delete("/delete-task/1");

            expect(res.status).toBe(200);
            expect(res.body.message).toBe(
                "Task deleted successfully!"
            );

            expect(res.body.task.id).toBe(1);
            expect(res.body.task.title).toBe("Original Task");
        });

        test("should return 404 when the task does not exist", async () => {
            const res = await request(app)
                .delete("/delete-task/999");

            expect(res.status).toBe(404);
            expect(res.body.message).toBe("Task not found.");
        });

        test("should remove only the selected task", async () => {
            await request(app)
                .delete("/delete-task/1");

            const savedData = JSON.parse(
                await fs.readFile(TASKS_FILE, "utf8")
            );

            expect(savedData).toHaveLength(1);
            expect(savedData[0].id).toBe(2);
            expect(savedData[0].title).toBe("Another Task");
        });

    });
});
