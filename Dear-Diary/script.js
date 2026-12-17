
var calendarGrid = document.getElementById("calendarGrid");
var monthYear = document.getElementById("monthYear");
var selectedDateLabel = document.getElementById("selectedDateLabel");

var entryTitle = document.getElementById("entryTitle");
var entryText = document.getElementById("entryText");
var saveBtn = document.getElementById("saveBtn");
var cancelEdit = document.getElementById("cancelEdit");
var wordCount = document.getElementById("wordCount");

var entriesList = document.getElementById("entriesList");
var searchInput = document.getElementById("searchInput");
var moodFilter = document.getElementById("moodFilter");

var deleteModal = document.getElementById("deleteModal");
var confirmDelete = document.getElementById("confirmDelete");
var cancelDelete = document.getElementById("cancelDelete");

var toast = document.getElementById("toast");

var today = new Date();

function formatDate(date) {
    var year = date.getFullYear();
    var month = String(date.getMonth() + 1).padStart(2, "0");
    var day = String(date.getDate()).padStart(2, "0");

    return year + "-" + month + "-" + day;
}

var selectedDate = formatDate(today);
var currentMonth = today.getMonth();
var currentYear = today.getFullYear();

var selectedMood = "Happy";
var editingId = null;
var deletingId = null;

var entries = JSON.parse(localStorage.getItem("dearDiaryEntries")) || [];

var moodEmojis = {
    Happy: "😊",
    Calm: "😌",
    Sad: "🥺",
    Excited: "🤩",
    Loved: "🥰"
};

function saveToStorage() {
    localStorage.setItem("dearDiaryEntries", JSON.stringify(entries));
}

function showToast(message) {
    toast.textContent = message;
    toast.classList.add("show");

    setTimeout(function() {
        toast.classList.remove("show");
    }, 2500);
}

// HEADER DATE

document.getElementById("headerDate").textContent =
    today.toLocaleDateString("en-US", {
        weekday: "short",
        day: "numeric",
        month: "short",
        year: "numeric"
    });

// CALENDAR

function renderCalendar() {
    calendarGrid.innerHTML = "";

    var firstDay = new Date(currentYear, currentMonth, 1).getDay();
    var totalDays = new Date(currentYear, currentMonth + 1, 0).getDate();

    // Convert Sunday-first to Monday-first
    var startingDay = (firstDay + 6) % 7;

    monthYear.textContent = new Date(currentYear, currentMonth).toLocaleDateString(
        "en-US",
        { month: "long", year: "numeric" }
    );

    for (var i = 0; i < startingDay; i++) {
        var empty = document.createElement("div");
        empty.className = "calendar-day empty";
        calendarGrid.appendChild(empty);
    }

    for (var day = 1; day <= totalDays; day++) {
        var dateString = formatDate(new Date(currentYear, currentMonth, day));

        var button = document.createElement("button");
        button.className = "calendar-day";
        button.textContent = day;

        if (dateString === selectedDate) {
            button.classList.add("selected");
        }

        if (dateString === formatDate(today)) {
            button.classList.add("today");
        }

        var hasEntry = entries.some(function(entry) {
            return entry.date === dateString;
        });

        if (hasEntry) {
            button.classList.add("has-entry");
        }

        button.addEventListener("click", function(date) {
            return function() {
                selectedDate = date;
                resetEditor();
                updateSelectedDate();
                renderCalendar();
                renderEntries();
            };
        }(dateString));

        calendarGrid.appendChild(button);
    }
}

document.getElementById("prevMonth").addEventListener("click", function() {
    currentMonth--;

    if (currentMonth < 0) {
        currentMonth = 11;
        currentYear--;
    }

    renderCalendar();
});

document.getElementById("nextMonth").addEventListener("click", function() {
    currentMonth++;

    if (currentMonth > 11) {
        currentMonth = 0;
        currentYear++;
    }

    renderCalendar();
});

// SELECTED DATE

function updateSelectedDate() {
    var date = new Date(selectedDate + "T12:00:00");

    selectedDateLabel.textContent = date.toLocaleDateString("en-US", {
        weekday: "short",
        day: "numeric",
        month: "short",
        year: "numeric"
    });

    document.getElementById("editorTitle").textContent =
        selectedDate === formatDate(today) ? "Today's Diary" : "Your Diary";
}

// MOOD SELECTION

var moodButtons = document.querySelectorAll(".mood-option");

moodButtons.forEach(function(button) {
    button.addEventListener("click", function() {
        moodButtons.forEach(function(item) {
            item.classList.remove("active");
        });

        button.classList.add("active");
        selectedMood = button.getAttribute("data-mood");
    });
});

function setMood(mood) {
    selectedMood = mood;

    moodButtons.forEach(function(button) {
        button.classList.remove("active");

        if (button.getAttribute("data-mood") === mood) {
            button.classList.add("active");
        }
    });
}

// WORD COUNTER

entryText.addEventListener("input", function() {
    var text = entryText.value.trim();

    if (text === "") {
        wordCount.textContent = "0 words";
    } else {
        var words = text.split(/\s+/).length;
        wordCount.textContent = words + (words === 1 ? " word" : " words");
    }
});

// RESET EDITOR

function resetEditor() {
    entryTitle.value = "";
    entryText.value = "";
    wordCount.textContent = "0 words";

    editingId = null;
    saveBtn.textContent = "Save My Entry ✨";
    cancelEdit.style.display = "none";

    setMood("Happy");
}

// SAVE AND UPDATE ENTRY

saveBtn.addEventListener("click", function() {
    var title = entryTitle.value.trim();
    var text = entryText.value.trim();

    if (title === "" || text === "") {
        showToast("Please add a title and your diary thoughts ♡");
        return;
    }

    if (editingId !== null) {
        entries = entries.map(function(entry) {
            if (entry.id === editingId) {
                entry.title = title;
                entry.text = text;
                entry.mood = selectedMood;
                entry.date = selectedDate;
            }

            return entry;
        });

        showToast("Your memory has been updated! ♡");
    } else {
        var newEntry = {
            id: Date.now(),
            date: selectedDate,
            title: title,
            text: text,
            mood: selectedMood
        };

        entries.unshift(newEntry);
        showToast("Your memory has been saved! ✨");
    }

    saveToStorage();
    resetEditor();
    renderCalendar();
    renderEntries();
    updateStats();
});

cancelEdit.addEventListener("click", function() {
    resetEditor();
});

// DISPLAY ENTRIES

function renderEntries() {
    entriesList.innerHTML = "";

    var searchValue = searchInput.value.toLowerCase();
    var filterValue = moodFilter.value;

    var filteredEntries = entries.filter(function(entry) {
        var matchesSearch =
            entry.title.toLowerCase().includes(searchValue) ||
            entry.text.toLowerCase().includes(searchValue);

        var matchesMood =
            filterValue === "All" || entry.mood === filterValue;

        return matchesSearch && matchesMood;
    });

    document.getElementById("entryCount").textContent =
        filteredEntries.length + (filteredEntries.length === 1 ? " memory" : " memories");

    if (filteredEntries.length === 0) {
        entriesList.innerHTML = `
            <div class="empty-state">
                <span>📔</span>
                No memories found yet.<br>
                Start writing your little moments!
            </div>
        `;
        return;
    }

    filteredEntries.forEach(function(entry) {
        var card = document.createElement("div");
        card.className = "entry-card";

        var content = document.createElement("div");
        content.className = "entry-content";

        var meta = document.createElement("div");
        meta.className = "entry-meta";

        var date = document.createElement("span");
        date.textContent = new Date(entry.date + "T12:00:00").toLocaleDateString(
            "en-US",
            { day: "numeric", month: "short", year: "numeric" }
        );

        var mood = document.createElement("span");
        mood.className = "entry-mood";
        mood.textContent = moodEmojis[entry.mood] + " " + entry.mood;

        meta.appendChild(date);
        meta.appendChild(mood);

        var title = document.createElement("h3");
        title.textContent = entry.title;

        var paragraph = document.createElement("p");
        paragraph.textContent = entry.text;

        content.appendChild(meta);
        content.appendChild(title);
        content.appendChild(paragraph);

        var actions = document.createElement("div");
        actions.className = "entry-actions";

        var editButton = document.createElement("button");
        editButton.className = "edit-entry";
        editButton.textContent = "Edit";

        editButton.addEventListener("click", function() {
            editEntry(entry.id);
        });

        var deleteButton = document.createElement("button");
        deleteButton.className = "delete-entry";
        deleteButton.textContent = "Delete";

        deleteButton.addEventListener("click", function() {
            deletingId = entry.id;
            deleteModal.classList.add("show");
        });

        actions.appendChild(editButton);
        actions.appendChild(deleteButton);

        card.appendChild(content);
        card.appendChild(actions);

        entriesList.appendChild(card);
    });
}

// EDIT ENTRY

function editEntry(id) {
    var entry = entries.find(function(item) {
        return item.id === id;
    });

    if (!entry) return;

    selectedDate = entry.date;

    currentMonth = Number(entry.date.split("-")[1]) - 1;
    currentYear = Number(entry.date.split("-")[0]);

    editingId = id;

    entryTitle.value = entry.title;
    entryText.value = entry.text;

    setMood(entry.mood);

    saveBtn.textContent = "Update My Entry ✨";
    cancelEdit.style.display = "block";

    var words = entry.text.trim().split(/\s+/).length;
    wordCount.textContent = words + (words === 1 ? " word" : " words");

    updateSelectedDate();
    renderCalendar();

    document.querySelector(".diary-card").scrollIntoView({
        behavior: "smooth",
        block: "start"
    });
}

// DELETE ENTRY

cancelDelete.addEventListener("click", function() {
    deletingId = null;
    deleteModal.classList.remove("show");
});

confirmDelete.addEventListener("click", function() {
    if (deletingId === null) return;

    entries = entries.filter(function(entry) {
        return entry.id !== deletingId;
    });

    if (editingId === deletingId) {
        resetEditor();
    }

    deletingId = null;
    deleteModal.classList.remove("show");

    saveToStorage();
    renderCalendar();
    renderEntries();
    updateStats();

    showToast("Memory deleted successfully.");
});

// CLOSE MODAL BY CLICKING OUTSIDE

deleteModal.addEventListener("click", function(event) {
    if (event.target === deleteModal) {
        deletingId = null;
        deleteModal.classList.remove("show");
    }
});

// SEARCH AND FILTER

searchInput.addEventListener("input", renderEntries);
moodFilter.addEventListener("change", renderEntries);

// STATISTICS

function updateStats() {
    var total = entries.length;

    var monthTotal = entries.filter(function(entry) {
        return Number(entry.date.split("-")[1]) - 1 === currentMonth &&
               Number(entry.date.split("-")[0]) === currentYear;
    }).length;

    var uniqueDays = [];

    entries.forEach(function(entry) {
        if (!uniqueDays.includes(entry.date)) {
            uniqueDays.push(entry.date);
        }
    });

    document.getElementById("totalEntries").textContent = total;
    document.getElementById("monthEntries").textContent = monthTotal;
    document.getElementById("daysWritten").textContent = uniqueDays.length;
    document.getElementById("profileTotal").textContent = total;
}

// PROFILE PANEL

var profilePanel = document.getElementById("profilePanel");

document.getElementById("profileBtn").addEventListener("click", function() {
    profilePanel.classList.add("open");
});

document.getElementById("closeProfile").addEventListener("click", function() {
    profilePanel.classList.remove("open");
});

// DARK THEME

var themeToggle = document.getElementById("themeToggle");

if (localStorage.getItem("dearDiaryTheme") === "dark") {
    document.body.classList.add("dark");
    themeToggle.checked = true;
}

themeToggle.addEventListener("change", function() {
    if (themeToggle.checked) {
        document.body.classList.add("dark");
        localStorage.setItem("dearDiaryTheme", "dark");
    } else {
        document.body.classList.remove("dark");
        localStorage.setItem("dearDiaryTheme", "light");
    }
});

// NOTIFICATION PREFERENCE

var notificationToggle = document.getElementById("notificationToggle");

notificationToggle.checked =
    localStorage.getItem("dearDiaryNotifications") !== "off";

notificationToggle.addEventListener("change", function() {
    localStorage.setItem(
        "dearDiaryNotifications",
        notificationToggle.checked ? "on" : "off"
    );

    showToast(
        notificationToggle.checked
            ? "Notifications preference is on."
            : "Notifications preference is off."
    );
});

// INITIAL LOAD

updateSelectedDate();
renderCalendar();
renderEntries();
updateStats();
