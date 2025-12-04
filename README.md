# Activity Decider

Activity Decider is a simple collaborative web app that allows a group of people to decide what activity to do together.  
Users can create or join a shared room, see who is participating, vote on predefined activities, and view the final results.


## Features

- Create a room with a nickname and room ID  
- Join an existing room  
- Live list of participants in the current room  
- Vote on predefined activities  
- Display aggregated voting results  
- Global room list with automatic updates  
- Option to clear all rooms (demo reset)


## Tech Stack

- **HTML5** — structure  
- **CSS3** — styling  
- **JavaScript (ES6)** — application logic  
- **REST API (Hash Service)** — backend used in the university course  
  - `/hash/rooms/...` for persisting rooms, participants, and votes

*Note:* This app requires the provided university Hash/Rooms backend to function fully.  
Without it, the UI loads normally but room data will not persist.


## Purpose

This project demonstrates:

- DOM manipulation in vanilla JavaScript
- API interaction with REST endpoints
- State synchronization using polling
- Clean separation of concerns (HTML/CSS/JS)
