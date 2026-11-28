import { UnstyledButton } from "@mantine/core";
import type { Location } from "../api/types";
import classes from "./PlanGrid.module.css";

const COLUMNS = ["A", "B", "C", "D", "E"];
const ROWS = [5, 4, 3, 2, 1]; // row 5 at the top, like looking down at the floor from the dock

interface Props {
  locations: Location[];
  selected: string | null;
  onSelect: (code: string) => void;
}

/**
 * DOM version of the floor map. Always rendered: it is the keyboard, screen-reader
 * and Playwright path, and the fallback when WebGL is unavailable.
 */
export function PlanGrid({ locations, selected, onSelect }: Props) {
  const byCode = new Map(locations.map((l) => [l.code, l]));

  return (
    <div className={classes.grid} role="group" aria-label="Warehouse floor plan">
      {ROWS.map((row) => (
        <div key={row} className={classes.row}>
          <span className={classes.axis} aria-hidden>
            {row}
          </span>
          {COLUMNS.map((col) => {
            const code = `${col}${row}`;
            const loc = byCode.get(code);
            const isTransfer = loc?.kind === "TRANSFER";
            const pallet = loc?.pallet;
            const state = isTransfer ? "transfer" : pallet ? "occupied" : "free";
            const stateText = isTransfer ? "XFER" : pallet ? "OCC" : "FREE";
            const label = isTransfer
              ? `${code}, transfer point`
              : pallet
                ? `${code}, occupied, pallet ${pallet.pallet_number}`
                : `${code}, free`;
            return (
              <UnstyledButton
                key={code}
                className={classes.cell}
                data-state={state}
                data-testid={`cell-${code}`}
                aria-label={label}
                aria-pressed={selected === code}
                onClick={() => onSelect(code)}
              >
                <span className={classes.code}>{code}</span>
                <span className={classes.state}>{stateText}</span>
              </UnstyledButton>
            );
          })}
        </div>
      ))}
      <div className={classes.row} aria-hidden>
        <span className={classes.axis} />
        {COLUMNS.map((c) => (
          <span key={c} className={classes.axis}>
            {c}
          </span>
        ))}
      </div>
    </div>
  );
}
