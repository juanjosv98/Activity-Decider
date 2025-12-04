"use strict";
{
    let currentRoomId = null;
    let currentNickname = null;
    let roomPollingInterval = null;
    let roomsListPollingInterval = null;
    let activitiesFormShown = false;

    const PRESET_ACTIVITIES = [
        {id: 1, name: "Go for a walk"},
        {id: 2, name: "Watch a movie"},
        {id: 3, name: "Play board games"},
        {id: 4, name: "Cook together"},
        {id: 5, name: "Visit a museum"},
        {id: 6, name: "Go cycling"},
        {id: 7, name: "Have a picnic"},
        {id: 8, name: "Do a puzzle"},
        {id: 9, name: "Read books"},
        {id: 10, name: "Try a new restaurant"}
    ];

    // Hide activities list initially
    document.getElementById('activities-list').classList.remove('visible');

    // Create room with hash service
    document.getElementById('create-room-confirm').onclick = function () {
        const nickname = document.getElementById('nickname').value.trim();
        let roomId = document.getElementById('room-id').value.trim();
        if (!nickname) {
            alert("Please enter a nickname.");
            return;
        }

        if (!roomId) {
            // Generate a simple room ID if none was entered
            roomId = "room-" + Math.random().toString(36).substring(2, 8);
        }

        const roomObj = {
            roomId: roomId,
            participants: [nickname],
            activities: PRESET_ACTIVITIES,
            votes: {}
        };

        fetch("/hash/rooms", {
            method: "POST",
            headers: {"Content-Type": "application/json"},
            body: JSON.stringify(roomObj)
        })
            .then(response => {
                if (!response.ok) throw new Error("Room creation failed.");
                return response.json();
            })
            .then(_ => {
                currentRoomId = roomId;
                currentNickname = nickname;
                showCurrentRoom(roomObj, nickname);
                createRoomsList();
                fetchAndDisplayRoomObj();
                startRoomPolling();
                startRoomsListPolling();
            })
            .catch(err => {
                console.error(err);
                alert("Could not create room.");
            });
    };

    // Join room with hash service
    document.getElementById('join-room-confirm').onclick = function () {
        const nickname = document.getElementById('nickname').value.trim();
        const roomId = document.getElementById('room-id').value.trim();
        if (!nickname || !roomId) {
            alert("Please enter both a nickname and a room ID.");
            return;
        }
        fetch(`/hash/rooms/${roomId}`, {
            method: "GET"
        })
            .then(response => {
                if (!response.ok) throw new Error();

                return response.json();
            })
            .then(roomObj => {
                if (roomObj && roomObj.roomId === roomId) {
                    // Add participant if not already in the list
                    if (!roomObj.participants) roomObj.participants = [];
                    if (!roomObj.participants.includes(nickname)) {
                        roomObj.participants.push(nickname);
                        // Update room with new participant
                        fetch(`/hash/rooms/${roomId}`, {
                            method: "PUT",
                            headers: {"Content-Type": "application/json"},
                            body: JSON.stringify(roomObj)
                        }).then(() => {
                            activitiesFormShown = false;
                            showCurrentRoom(roomObj, nickname);
                            currentRoomId = roomId;
                            currentNickname = nickname;
                            createRoomsList();
                            fetchAndDisplayRoomObj();
                            startRoomPolling();
                            startRoomsListPolling();
                        });
                    } else {
                        activitiesFormShown = false;
                        showCurrentRoom(roomObj, nickname);
                        currentRoomId = roomId;
                        currentNickname = nickname;
                        createRoomsList();
                        fetchAndDisplayRoomObj();
                        startRoomPolling();
                        startRoomsListPolling();
                    }
                } else {
                    alert("Room not found.");
                }
            })
            .catch(() => {
                alert("Room not found.");
            });
    };

    function showCurrentRoom(roomObj, nickname) {
        document.getElementById('current-room').style.display = 'block';
        document.getElementById('current-room-id').textContent = roomObj.roomId;
        document.getElementById('current-nickname').textContent = nickname;
        const ul = document.getElementById('current-participants');
        ul.innerHTML = '';
        if (roomObj.participants && roomObj.participants.length) {
            roomObj.participants.forEach(p => {
                const li = document.createElement('li');
                li.textContent = p;
                ul.appendChild(li);
            });
        }
    }

    document.getElementById('show-activities-btn').onclick = function () {
        // Toggle display of activity list and voting logic
        const activitiesListDiv = document.getElementById('activities-list');

        if (!activitiesFormShown) {
            populateActivities();
            activitiesListDiv.classList.add('visible');
            document.getElementById('voting-results').style.display = 'none';
            activitiesFormShown = true;
        } else {
            // If the activities form is already shown, hide it (or show results, depending on your logic)
            activitiesListDiv.classList.remove('visible');
            activitiesFormShown = false;
        }
    };

    function populateActivities() {
        const ul = document.getElementById('activities-ul');
        ul.innerHTML = '';
        PRESET_ACTIVITIES.forEach(activity => {
            const li = document.createElement('li');
            const label = document.createElement('label');
            const radio = document.createElement('input');
            radio.type = 'radio';
            radio.name = 'activity';
            radio.value = activity.id;
            label.appendChild(radio);
            label.appendChild(document.createTextNode(" " + activity.name));
            li.appendChild(label);
            ul.appendChild(li);
        });

        // Add a "Submit Vote" button, if not already existing
        let submitBtn = document.getElementById('submit-vote-btn');
        if (!submitBtn) {
            submitBtn = document.createElement('button');
            submitBtn.id = 'submit-vote-btn';
            submitBtn.textContent = 'Submit Vote';
            submitBtn.onclick = submitVote;
            document.getElementById('activities-list').appendChild(submitBtn);
        }
    }

    function submitVote() {
        const selected = document.querySelector('input[name="activity"]:checked');
        if (!selected) {
            alert("Please select an activity to vote.");
            return;
        }

        const activityId = selected.value;

        // Fetch the current room, update votes, and save
        fetch(`/hash/rooms/${currentRoomId}`, {
            method: "GET"
        })
            .then(response => response.json())
            .then(roomObj => {
                if (!roomObj.votes) roomObj.votes = {};
                if (!roomObj.votes[activityId]) {
                    roomObj.votes[activityId] = [];
                }
                if (!roomObj.votes[activityId].includes(currentNickname)) {
                    roomObj.votes[activityId].push(currentNickname);
                }
                return fetch(`/hash/rooms/${currentRoomId}`, {
                    method: "PUT",
                    headers: {"Content-Type": "application/json"},
                    body: JSON.stringify(roomObj)
                });
            })
            .then(() => {
                showVotingResults();
            })
            .catch(err => {
                console.error("Error submitting vote: ", err);
                alert("Could not submit vote.");
            });
    }

    function showVotingResults() {
        fetch(`/hash/rooms/${currentRoomId}`, {
            method: "GET"
        })
            .then(response => response.json())
            .then(roomObj => {
                const votes = roomObj.votes || {};
                const resultsUl = document.getElementById('results-ul');
                resultsUl.innerHTML = '';

                PRESET_ACTIVITIES.forEach(activity => {
                    const li = document.createElement('li');
                    const voters = votes[activity.id] || [];
                    const voterNames = voters.join(', ');
                    li.textContent = `${activity.name}: ${voters.length} vote(s)${voters.length ? " (" + voterNames + ")" : ""}`;
                    resultsUl.appendChild(li);
                });

                // Show voting results panel
                document.getElementById('voting-results').style.display = 'block';
            })
            .catch(err => {
                console.error("Error fetching voting results: ", err);
                alert("Could not fetch voting results.");
            });
    }

    function createRoomsList() {
        // Initially create roomsList object if not existing
        fetch('/hash/rooms/roomsList', {method: "GET"})
            .then(response => {
                if (!response.ok) {
                    // If roomsList does not exist, create it
                    return fetch('/hash/rooms/roomsList', {
                        method: "PUT",
                        headers: {"Content-Type": "application/json"},
                        body: JSON.stringify({roomsList: []})
                    }).then(() => ({roomsList: []}));
                }
                return response.json();
            })
            .then(obj => {
                if (!obj.roomsList) obj.roomsList = [];
                // Ensure current room is in the roomsList
                if (currentRoomId && !obj.roomsList.find(r => r.roomId === currentRoomId)) {
                    obj.roomsList.push({roomId: currentRoomId});
                    return fetch('/hash/rooms/roomsList', {
                        method: "PUT",
                        headers: {"Content-Type": "application/json"},
                        body: JSON.stringify(obj)
                    });
                }
            })
            .catch(err => console.error("Error creating roomsList:", err));
    }

    function fetchAndDisplayRoomObj() {
        fetch('/hash/rooms/roomsList', {method: "GET"})
            .then(response => response.json())
            .then(obj => {
                const roomsList = obj.roomsList || [];
                const ul = document.getElementById('rooms-ul');
                ul.innerHTML = '';

                const fetchPromises = roomsList.map(room =>
                    fetch(`/hash/rooms/${room.roomId}`, {method: "GET"})
                        .then(response => {
                            if (!response.ok) throw new Error();
                            return response.json();
                        })
                        .catch(() => null)
                );

                Promise.all(fetchPromises).then(rooms => {
                    rooms
                        .filter(roomObj => roomObj !== null)
                        .forEach(roomObj => {
                            const li = document.createElement('li');
                            const participants = roomObj.participants || [];
                            li.textContent = `Room: ${roomObj.roomId} (${participants.length} participant(s))`;
                            ul.appendChild(li);
                        });
                });
            })
            .catch(err => console.error("Error fetching roomsList:", err));
    }

    document.getElementById('refresh-rooms-btn').onclick = function () {
        fetchAndDisplayRoomObj();
    };

    document.getElementById('clear-rooms-btn').onclick = function () {
        // Deletes all rooms from roomsList and the individual room entries
        fetch('/hash/rooms/roomsList', {method: "GET"})
            .then(response => response.json())
            .then(obj => {
                const roomsList = obj.roomsList || [];
                const deletePromises = roomsList.map(room =>
                    fetch(`/hash/rooms/${room.roomId}`, {method: "DELETE"})
                );
                // After all deletes, clear the roomsList Object
                Promise.all(deletePromises).then(() => {
                    obj.roomsList = [];
                    fetch('/hash/rooms/roomsList', {
                        method: "PUT",
                        headers: {"Content-Type": "application/json"},
                        body: JSON.stringify(obj)
                    }).then(() => fetchAndDisplayRoomObj());
                });
            });
    };

    function startRoomPolling() {
        // Clear any existing interval
        if (roomPollingInterval) clearInterval(roomPollingInterval);

        roomPollingInterval = setInterval(() => {
            if (!currentRoomId) return;
            fetch(`/hash/rooms/${currentRoomId}`, {method: "GET"})
                .then(response => {
                    if (!response.ok) throw new Error("Room not found");
                    return response.json();
                })
                .then(roomObj => {
                    showCurrentRoom(roomObj, currentNickname);
                })
                .catch(err => {
                    console.error("Error polling current room:", err);
                });
        }, 3000); // Poll every 3 seconds
    }

    function startRoomsListPolling() {
        // Clear any existing interval
        if (roomsListPollingInterval) clearInterval(roomsListPollingInterval);

        roomsListPollingInterval = setInterval(() => {
            fetchAndDisplayRoomObj();
        }, 5000); // Poll every 5 seconds
    }

    // Initial fetch to display rooms
    createRoomsList();
    fetchAndDisplayRoomObj();
    startRoomsListPolling();
}
