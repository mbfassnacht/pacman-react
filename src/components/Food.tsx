import React from "react";
import styled from "styled-components";
import colors from "../styles/Colors";
import { CELL_SIZE } from "../game/config";

export type FoodProps = {
  top: number;
  left: number;
};

const Food = ({ top, left }: FoodProps) => (
  <StyledFood style={{ top, left }}>
    <div className="effective-food"></div>
  </StyledFood>
);

const StyledFood = styled.div`
  width: ${CELL_SIZE}px;
  height: ${CELL_SIZE}px;
  position: absolute;

  .effective-food {
    border-radius: 50px;
    width: 10px;
    height: 10px;
    background-color: ${colors.color2};
    /* Centred in the cell, so it lines up with the characters. */
    margin: ${(CELL_SIZE - 10) / 2}px;
  }
`;

// Food never changes once placed, so it can skip the per-tick re-renders.
export default React.memo(Food);
