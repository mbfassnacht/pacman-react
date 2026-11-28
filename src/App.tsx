import React from "react";
import "./App.css";
import Header from "./components/Header";
import Scene from "./components/Scene";
import { GameProvider } from "./context/GameContext";

function App() {
  return (
    <div className="pacman-app">
      <GameProvider>
        <Header />
        <Scene />
      </GameProvider>
    </div>
  );
}

export default App;
