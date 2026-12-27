// Mock file system operations before importing the utility
jest.mock("fs", () => ({
    promises: {
        readFile: jest.fn(),
        writeFile: jest.fn()
    }
}));

const fs = require("fs").promises;
const { editTask, deleteTask } = require("../utils/DevanandaThayyullathilUtil");


describe("editTask()", () => {
    const mockTasks = [
        {
            id: 1,
            title: "Old Task",
            description: "Old Description",
            category: "School",
            priority: "Low",
            status: "Pending",
            deadline: "2027-12-30",
            createdAt: "2026-01-01"
        },
        {
            id: 2,
            title: "Another Task",
            description: "Another Description",
            category: "Personal",
            priority: "Medium",
            status: "In Progress",
            deadline: "2027-12-31"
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

    let req;
    let res;

    beforeEach(() => {
        jest.clearAllMocks();

        req = {
            params: { id: "1" },
            body: { ...validUpdate }
        };

        res = {
            status: jest.fn().mockReturnThis(),
            json: jest.fn()
        };

        fs.readFile.mockResolvedValue(JSON.stringify(mockTasks));
        fs.writeFile.mockResolvedValue(undefined);
    });

    test("should update an existing task successfully", async () => {
        await editTask(req, res);

        expect(res.status).toHaveBeenCalledWith(200);
        expect(res.json).toHaveBeenCalledWith(
            expect.objectContaining({
                message: "Task updated successfully!"
            })
        );

        expect(fs.writeFile).toHaveBeenCalledTimes(1);
    });

    test("should preserve the original task ID and other properties", async () => {
        await editTask(req, res);

        const savedTasks = JSON.parse(fs.writeFile.mock.calls[0][1]);

        expect(savedTasks[0].id).toBe(1);
        expect(savedTasks[0].createdAt).toBe("2026-01-01");
    });

    test("should return 404 when the task does not exist", async () => {
        req.params.id = "999";

        await editTask(req, res);

        expect(res.status).toHaveBeenCalledWith(404);
        expect(fs.writeFile).not.toHaveBeenCalled();
    });

    test("should reject missing fields", async () => {
        req.body.title = "";

        await editTask(req, res);

        expect(res.status).toHaveBeenCalledWith(400);
        expect(fs.writeFile).not.toHaveBeenCalled();
    });

    test("should reject an invalid priority", async () => {
        req.body.priority = "Urgent";

        await editTask(req, res);

        expect(res.status).toHaveBeenCalledWith(400);
        expect(fs.writeFile).not.toHaveBeenCalled();
    });

    test("should reject an invalid status", async () => {
        req.body.status = "Started";

        await editTask(req, res);

        expect(res.status).toHaveBeenCalledWith(400);
        expect(fs.writeFile).not.toHaveBeenCalled();
    });

    test("should reject an invalid calendar date", async () => {
        req.body.deadline = "2026-02-30";

        await editTask(req, res);

        expect(res.status).toHaveBeenCalledWith(400);
        expect(fs.writeFile).not.toHaveBeenCalled();
    });

    test("should reject duplicate task titles", async () => {
        req.body.title = "Another Task";

        await editTask(req, res);

        expect(res.status).toHaveBeenCalledWith(400);
        expect(fs.writeFile).not.toHaveBeenCalled();
    });

    test("should reject duplicate task descriptions", async () => {
        req.body.description = "Another Description";

        await editTask(req, res);

        expect(res.status).toHaveBeenCalledWith(400);
        expect(fs.writeFile).not.toHaveBeenCalled();
    });

    test("should reject a changed deadline in the past", async () => {
        req.body.deadline = "2000-01-01";

        await editTask(req, res);

        expect(res.status).toHaveBeenCalledWith(400);
        expect(fs.writeFile).not.toHaveBeenCalled();
    });

    test("should allow an unchanged deadline even if it is in the past", async () => {
        const pastDeadline = "2000-01-01";

        const tasksWithPastDeadline = [
            {
                id: 1,
                title: "Old Task",
                description: "Old Description",
                category: "School",
                priority: "Low",
                status: "Pending",
                deadline: pastDeadline
            }
        ];

        req.body.deadline = pastDeadline;
        fs.readFile.mockResolvedValue(JSON.stringify(tasksWithPastDeadline));

        await editTask(req, res);

        expect(res.status).toHaveBeenCalledWith(200);
        expect(fs.writeFile).toHaveBeenCalledTimes(1);
    });

    test("should trim whitespace from editable fields", async () => {
        req.body = {
            title: "  Updated Task  ",
            description: "  Updated Description  ",
            category: "  Development  ",
            priority: "High",
            status: "Completed",
            deadline: "2027-12-30"
        };

        await editTask(req, res);

        const savedTasks = JSON.parse(fs.writeFile.mock.calls[0][1]);

        expect(savedTasks[0].title).toBe("Updated Task");
        expect(savedTasks[0].description).toBe("Updated Description");
        expect(savedTasks[0].category).toBe("Development");
    });

    test("should return an empty task list when tasks.json is missing", async () => {
        const error = new Error("File not found");
        error.code = "ENOENT";

        fs.readFile.mockRejectedValue(error);

        await editTask(req, res);

        expect(res.status).toHaveBeenCalledWith(404);
        expect(fs.writeFile).not.toHaveBeenCalled();
    });

    test("should return 500 when reading tasks.json fails", async () => {
        fs.readFile.mockRejectedValue(new Error("Read failed"));

        await editTask(req, res);

        expect(res.status).toHaveBeenCalledWith(500);
        expect(fs.writeFile).not.toHaveBeenCalled();
    });

    test("should return 500 when tasks.json contains invalid JSON", async () => {
        fs.readFile.mockResolvedValue("{ invalid json }");

        await editTask(req, res);

        expect(res.status).toHaveBeenCalledWith(500);
        expect(fs.writeFile).not.toHaveBeenCalled();
    });

    test("should return 500 when saving the updated task fails", async () => {
        fs.writeFile.mockRejectedValue(new Error("Write failed"));

        await editTask(req, res);

        expect(res.status).toHaveBeenCalledWith(500);
    });

    describe("deleteTask()", () => {
        const mockTasks = [
            {
                id: 1,
                title: "Task One",
                description: "First task",
                category: "School",
                priority: "High",
                status: "Pending",
                deadline: "2027-12-30"
            },
            {
                id: 2,
                title: "Task Two",
                description: "Second task",
                category: "Personal",
                priority: "Low",
                status: "Completed",
                deadline: "2027-12-31"
            }
        ];

        let req;
        let res;

        beforeEach(() => {
            jest.clearAllMocks();

            req = {
                params: { id: "1" }
            };

            res = {
                status: jest.fn().mockReturnThis(),
                json: jest.fn()
            };

            fs.readFile.mockResolvedValue(JSON.stringify(mockTasks));
            fs.writeFile.mockResolvedValue(undefined);
        });

        test("should delete an existing task successfully", async () => {
            await deleteTask(req, res);

            expect(res.status).toHaveBeenCalledWith(200);
            expect(res.json).toHaveBeenCalledWith(
                expect.objectContaining({
                    message: "Task deleted successfully!"
                })
            );

            expect(fs.writeFile).toHaveBeenCalledTimes(1);
        });

        test("should remove only the selected task", async () => {
            await deleteTask(req, res);

            const savedTasks = JSON.parse(fs.writeFile.mock.calls[0][1]);

            expect(savedTasks).toHaveLength(1);
            expect(savedTasks[0].id).toBe(2);
        });

        test("should return 404 when the task does not exist", async () => {
            req.params.id = "999";

            await deleteTask(req, res);

            expect(res.status).toHaveBeenCalledWith(404);
            expect(fs.writeFile).not.toHaveBeenCalled();
        });

        test("should return 404 when tasks.json is missing", async () => {
            const error = new Error("File not found");
            error.code = "ENOENT";

            fs.readFile.mockRejectedValue(error);

            await deleteTask(req, res);

            expect(res.status).toHaveBeenCalledWith(404);
            expect(fs.writeFile).not.toHaveBeenCalled();
        });

        test("should return 500 when reading tasks.json fails", async () => {
            fs.readFile.mockRejectedValue(new Error("Read failed"));

            await deleteTask(req, res);

            expect(res.status).toHaveBeenCalledWith(500);
            expect(fs.writeFile).not.toHaveBeenCalled();
        });

        test("should return 500 when saving deleted tasks fails", async () => {
            fs.writeFile.mockRejectedValue(new Error("Write failed"));

            await deleteTask(req, res);

            expect(res.status).toHaveBeenCalledWith(500);
        });
    });

    test("should return 500 when tasks.json contains a non-array JSON value", async () => {
        fs.readFile.mockResolvedValue(JSON.stringify({ task: "Invalid format" }));

        await editTask(req, res);

        expect(res.status).toHaveBeenCalledWith(500);
        expect(fs.writeFile).not.toHaveBeenCalled();
    });

    test("should reject a deadline with an invalid date format", async () => {
        req.body.deadline = "30-12-2027";

        await editTask(req, res);

        expect(res.status).toHaveBeenCalledWith(400);
        expect(fs.writeFile).not.toHaveBeenCalled();
    });

    test("should handle an undefined request body", async () => {
        req.body = undefined;

        await editTask(req, res);

        expect(res.status).toHaveBeenCalledWith(400);
        expect(res.json).toHaveBeenCalledWith({
            message: "All fields are required."
        });

        expect(fs.writeFile).not.toHaveBeenCalled();
    });

});
