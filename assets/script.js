// -----------------------------------------
// Sticky Wall To-do App
// Uses the DummyJSON Todos API
// -----------------------------------------

const API_URL = "https://dummyjson.com/todos";

let todos = [];
let currentFilter = "all";
let searchText = "";
let nextSkip = 11;

const notesGrid = document.querySelector("#notesGrid");
const searchInput = document.querySelector("#searchInput");
const statusMessage = document.querySelector("#statusMessage");
const modalBackdrop = document.querySelector("#modalBackdrop");
const addTodoForm = document.querySelector("#addTodoForm");
const todoInput = document.querySelector("#todoInput");
const formMessage = document.querySelector("#formMessage");
const closeModalButton = document.querySelector("#closeModalButton");
const loadMoreButton = document.querySelector("#loadMoreButton");

const noteColours = ["colour-0", "colour-1", "colour-2", "colour-3"];

// Display today's date in the header.
document.querySelector("#todayDate").textContent =
    new Date().toLocaleDateString(undefined, {
        weekday: "short",
        month: "short",
        day: "numeric",
        year: "numeric"
    });

// Show a message on the page. The message is not sent only to the console.
function showMessage(message, type = "error") {
    statusMessage.textContent = message;
    statusMessage.className = `status-message show ${type === "success" ? "success" : ""}`;

    // Hide the message after a few seconds.
    window.clearTimeout(showMessage.timer);
    showMessage.timer = window.setTimeout(() => {
        statusMessage.className = "status-message";
        statusMessage.textContent = "";
    }, 4500);
}

// Hide the current message.
function clearMessage() {
    statusMessage.textContent = "";
    statusMessage.className = "status-message";
}

// Load the first 11 to-dos from the API.
async function loadTodos() {
    notesGrid.textContent = "";
    const loadingText = document.createElement("p");
    loadingText.className = "loading-message";
    loadingText.textContent = "Loading...";
    notesGrid.appendChild(loadingText);

    try {
        const response = await fetch(`${API_URL}?limit=11`);

        if (!response.ok) {
            throw new Error("Could not load the to-dos. Please try again.");
        }

        const data = await response.json();

        // The API response is an object. The actual array is data.todos.
        todos = data.todos.map(todo => ({
            ...todo,
            isLocal: false
        }));

        render();
    } catch (error) {
        notesGrid.textContent = "";
        const errorText = document.createElement("p");
        errorText.className = "empty-message";
        errorText.textContent = "Could not load notes. Check your internet connection and refresh the page.";
        notesGrid.appendChild(errorText);
        showMessage(error.message || "Something went wrong while loading notes.");
    }
}

// Return notes that match both the selected filter and the search text.
function getVisibleTodos() {
    return todos.filter(todo => {
        const matchesFilter =
            currentFilter === "all" ||
            (currentFilter === "pending" && !todo.completed) ||
            (currentFilter === "completed" && todo.completed);

        const matchesSearch = todo.todo
            .toLowerCase()
            .includes(searchText.toLowerCase());

        return matchesFilter && matchesSearch;
    });
}

// Update the three count badges.
function updateCounts() {
    const allCount = todos.length;
    const pendingCount = todos.filter(todo => !todo.completed).length;
    const completedCount = todos.filter(todo => todo.completed).length;

    document.querySelector("#allCount").textContent = allCount;
    document.querySelector("#pendingCount").textContent = pendingCount;
    document.querySelector("#completedCount").textContent = completedCount;
}

// Create one note card safely using textContent.
function createNoteCard(todo, index) {
    const card = document.createElement("article");
    card.className = `note-card ${noteColours[index % noteColours.length]}`;

    if (todo.completed) {
        card.classList.add("completed");
    }

    const title = document.createElement("h2");
    title.textContent = todo.todo;

    const userLine = document.createElement("p");
    userLine.className = "note-meta";
    const userLabel = document.createElement("strong");
    userLabel.textContent = `User ${todo.userId}`;
    userLine.appendChild(userLabel);

    const stateLine = document.createElement("p");
    stateLine.className = "note-meta";
    stateLine.textContent = todo.completed ? "Completed" : "Pending";

    const actions = document.createElement("div");
    actions.className = "note-actions";

    const toggleButton = document.createElement("button");
    toggleButton.type = "button";
    toggleButton.className = "note-action";
    toggleButton.textContent = todo.completed ? "Undo" : "Done";
    toggleButton.addEventListener("click", () => toggleTodo(todo.id, toggleButton));

    const deleteButton = document.createElement("button");
    deleteButton.type = "button";
    deleteButton.className = "note-action delete";
    deleteButton.textContent = "Delete";
    deleteButton.addEventListener("click", () => deleteTodo(todo.id, deleteButton));

    actions.append(toggleButton, deleteButton);
    card.append(title, userLine, stateLine, actions);

    return card;
}

// Draw notes, the plus card, badges and active filter.
function render() {
    updateCounts();

    document.querySelectorAll(".filter-button").forEach(button => {
        const isActive = button.dataset.filter === currentFilter;
        button.classList.toggle("active", isActive);
        button.setAttribute("aria-pressed", String(isActive));
    });

    notesGrid.textContent = "";
    const visibleTodos = getVisibleTodos();

    if (visibleTodos.length === 0) {
        const emptyText = document.createElement("p");
        emptyText.className = "empty-message";
        emptyText.textContent = "No notes found";
        notesGrid.appendChild(emptyText);
    } else {
        visibleTodos.forEach((todo, index) => {
            notesGrid.appendChild(createNoteCard(todo, index));
        });
    }

    // The plus card is always the last item in the grid.
    const addCard = document.createElement("button");
    addCard.type = "button";
    addCard.className = "add-card";
    addCard.setAttribute("aria-label", "Add a new to-do");
    const plusIcon = document.createElement("i");
    plusIcon.className = "fa-solid fa-plus";
    plusIcon.setAttribute("aria-hidden", "true");
    addCard.appendChild(plusIcon);
    addCard.addEventListener("click", openAddForm);
    notesGrid.appendChild(addCard);
}

// Send a POST request and add the returned note to our own array.
async function addTodo(text) {
    const cleanText = text.trim();

    if (cleanText === "") {
        formMessage.textContent = "Please enter a to-do before adding.";
        return;
    }

    const submitButton = addTodoForm.querySelector('button[type="submit"]');
    submitButton.disabled = true;
    submitButton.textContent = "Adding...";

    try {
        const response = await fetch(`${API_URL}/add`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                todo: cleanText,
                completed: false,
                userId: 5
            })
        });

        if (!response.ok) {
            throw new Error("The new to-do could not be added. Please try again.");
        }

        const newTodo = await response.json();

        // DummyJSON returns the same example id for added notes.
        // Use a unique local id so multiple new notes can exist together.
        todos.push({
            ...newTodo,
            id: Date.now(),
            isLocal: true
        });

        addTodoForm.reset();
        formMessage.textContent = "";
        closeAddForm();
        currentFilter = "all";
        searchText = "";
        searchInput.value = "";
        render();
        showMessage("Your new note has been added.", "success");
    } catch (error) {
        formMessage.textContent = error.message || "Something went wrong. Please try again.";
    } finally {
        submitButton.disabled = false;
        submitButton.textContent = "Add note";
    }
}

// Toggle a note between completed and pending.
async function toggleTodo(id, button) {
    const todo = todos.find(item => item.id === id);
    if (!todo) return;

    const newCompletedValue = !todo.completed;
    button.disabled = true;

    try {
        // Local notes do not exist on the API, so update only our array.
        if (!todo.isLocal) {
            const response = await fetch(`${API_URL}/${id}`, {
                method: "PUT",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    completed: newCompletedValue
                })
            });

            if (!response.ok) {
                throw new Error("Could not update this note. Your note was not changed.");
            }
        }

        todo.completed = newCompletedValue;
        render();
        showMessage(newCompletedValue ? "Note marked as completed." : "Note moved back to pending.", "success");
    } catch (error) {
        showMessage(error.message || "Could not update this note.");
        button.disabled = false;
    }
}

// Delete a note. Remove it from the page only after a successful API reply.
async function deleteTodo(id, button) {
    const todoIndex = todos.findIndex(item => item.id === id);
    if (todoIndex === -1) return;

    const todo = todos[todoIndex];
    button.disabled = true;

    try {
        // Skip DELETE for locally-created notes.
        if (!todo.isLocal) {
            const response = await fetch(`${API_URL}/${id}`, {
                method: "DELETE"
            });

            if (!response.ok) {
                throw new Error("Could not delete this note. It is still on the page.");
            }
        }

        todos.splice(todoIndex, 1);
        render();
        showMessage("Note deleted.", "success");
    } catch (error) {
        showMessage(error.message || "Could not delete this note.");
        button.disabled = false;
    }
}

// Open and close the add form.
function openAddForm() {
    formMessage.textContent = "";
    modalBackdrop.hidden = false;
    todoInput.focus();
}

function closeAddForm() {
    modalBackdrop.hidden = true;
}

// Filter buttons.
document.querySelectorAll(".filter-button").forEach(button => {
    button.addEventListener("click", () => {
        currentFilter = button.dataset.filter;
        render();
    });
});

// Search works together with the current filter.
searchInput.addEventListener("input", event => {
    searchText = event.target.value.trim();
    render();
});

// Add form submission.
addTodoForm.addEventListener("submit", event => {
    event.preventDefault();
    addTodo(todoInput.value);
});

closeModalButton.addEventListener("click", closeAddForm);

// Close the modal when the user clicks outside the form.
modalBackdrop.addEventListener("click", event => {
    if (event.target === modalBackdrop) {
        closeAddForm();
    }
});

// Close the modal with Escape.
document.addEventListener("keydown", event => {
    if (event.key === "Escape" && !modalBackdrop.hidden) {
        closeAddForm();
    }
});

// BONUS: load the next batch using limit and skip.
async function loadMoreTodos() {
    loadMoreButton.disabled = true;
    loadMoreButton.textContent = "Loading...";

    try {
        const response = await fetch(`${API_URL}?limit=11&skip=${nextSkip}`);

        if (!response.ok) {
            throw new Error("Could not load more notes.");
        }

        const data = await response.json();
        const nextTodos = data.todos.map(todo => ({
            ...todo,
            isLocal: false
        }));

        // Avoid duplicate ids if the API returns overlapping records.
        const existingIds = new Set(todos.map(todo => todo.id));
        nextTodos.forEach(todo => {
            if (!existingIds.has(todo.id)) {
                todos.push(todo);
            }
        });

        nextSkip += 11;
        render();
        showMessage("More notes loaded.", "success");

        if (nextSkip >= data.total) {
            loadMoreButton.hidden = true;
        }
    } catch (error) {
        showMessage(error.message || "Could not load more notes.");
    } finally {
        loadMoreButton.disabled = false;
        loadMoreButton.textContent = "Load more notes";
    }
}

loadMoreButton.addEventListener("click", loadMoreTodos);

// Start the app.
loadTodos();
