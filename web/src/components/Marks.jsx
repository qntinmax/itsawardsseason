import { AwardIcon } from "../awards.jsx";
import { countLabel } from "../api.js";

export function Marks({ tallies, awards }) {
  const visible = awards.filter((award) => tallies?.[award.id]?.nominations || tallies?.[award.id]?.shortlists);
  if (!visible.length) return null;
  return (
    <div className="marks">
      {visible.map((award) => {
        const tally = tallies[award.id];
        const won = tally.wins > 0;
        const shortlistOnly = !tally.nominations && tally.shortlists > 0;
        const shown = won ? tally.wins : shortlistOnly ? tally.shortlists : tally.nominations;
        const label = won
          ? `${award.name}, ${countLabel(tally.wins, "win")} from ${countLabel(tally.nominations, "nomination")}`
          : shortlistOnly
            ? `${award.name}, ${tally.shortlists} shortlist ${tally.shortlists === 1 ? "place" : "places"}, not a nomination`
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
