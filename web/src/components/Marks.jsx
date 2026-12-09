import { AwardIcon } from "../awards.jsx";
import { countLabel } from "../api.js";

export function Marks({ tallies, awards }) {
  const visible = awards.filter((award) => tallies?.[award.id]?.nominations);
  if (!visible.length) return null;
  return (
    <div className="marks">
      {visible.map((award) => {
        const tally = tallies[award.id];
        const won = tally.wins > 0;
        const shown = won ? tally.wins : tally.nominations;
        const label = won
          ? `${award.name}, ${countLabel(tally.wins, "win")} from ${countLabel(tally.nominations, "nomination")}`
          : `${award.name}, ${countLabel(tally.nominations, "nomination")}`;
        return (
          <span className={won ? "mark win" : "mark"} title={label} key={award.id}>
            <AwardIcon id={award.id} />
            <span className="count">{shown}</span>
            <span className="sr">{label}</span>
          </span>
        );
      })}
    </div>
  );
}
