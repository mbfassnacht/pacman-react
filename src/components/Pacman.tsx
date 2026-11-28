import React from "react";
import styled, { keyframes } from "styled-components";
import { Position } from "../types/position";
import { DIRECTION, Direction } from "../types/direction";
import { COLOR } from "../types/color";
import colors from "../styles/Colors";
import { CHARACTER_SIZE } from "../game/config";

interface StyledPacmanProps {
  direction: Direction;
  isAlive: boolean;
}

type PacmanMouthProps = {
  moving: boolean;
};

type PacmanProps = {
  position: Position;
  direction: Direction;
  isAlive: boolean;
  isMoving: boolean;
};

const Pacman = ({ position, direction, isAlive, isMoving }: PacmanProps) => (
  <StyledPacman
    tabIndex={0}
    style={{ top: position.top, left: position.left }}
    direction={direction}
    isAlive={isAlive}
  >
    <PacmanEye />
    <PacmanMouth moving={isMoving} />
  </StyledPacman>
);

const eat = keyframes`
  0% {
    clip-path: polygon(100% 74%, 44% 48%, 100% 21%);
  }
  25% {
    clip-path: polygon(100% 60%, 44% 48%, 100% 35%);
  }
  50% {
    clip-path: polygon(100% 50%, 44% 48%, 100% 60%);
  }
  75% {
    clip-path: polygon(100% 59%, 44% 48%, 100% 35%);
  }
  100% {
    clip-path: polygon(100% 74%, 44% 48%, 100% 21%);
  }
`;

const StyledPacman = styled.div<StyledPacmanProps>`
  position: absolute;
  transform: ${(props) => {
    switch (props.direction) {
      case DIRECTION.LEFT:
        return "rotateY(180deg)";
      case DIRECTION.UP:
        return "rotate(-90deg)";
      case DIRECTION.DOWN:
        return "rotate(90deg)";
      default:
        return "rotate(0deg)";
    }
  }};
  width: ${CHARACTER_SIZE}px;
  height: ${CHARACTER_SIZE}px;
  border-radius: 50%;
  background: ${(props) => (props.isAlive ? colors.color2 : COLOR.PACMAN_DEAD)};
`;

const PacmanEye = styled.div`
  position: absolute;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  top: 10px;
  right: 26px;
  background: ${colors.color1};
`;

const PacmanMouth = styled.div<PacmanMouthProps>`
  animation-name: ${eat};
  animation-duration: 0.7s;
  animation-iteration-count: ${(props) =>
    props.moving ? "infinite" : "initial"};
  background: ${colors.color1};
  position: absolute;
  width: 100%;
  height: 100%;
  clip-path: polygon(100% 74%, 44% 48%, 100% 21%);
`;

export default Pacman;
