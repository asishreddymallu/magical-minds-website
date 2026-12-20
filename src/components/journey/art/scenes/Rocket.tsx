import { Cloud, SkyStar } from "../parts";
import { Rocket } from "../vehicles";

/** Endeavours: a rocket lifting off into the twilight, the child at its window. */
export function RocketScene() {
  return (
    <>
      <SkyStar x={44} y={42} size={12} />
      <SkyStar x={282} y={56} size={16} />
      <SkyStar x={60} y={150} size={9} className="fill-gold-soft" />
      <SkyStar x={266} y={168} size={10} />
      <SkyStar x={104} y={22} size={7} className="fill-gold-soft" />
      <Cloud x={70} y={236} width={84} className="fill-navy-500" />
      <Cloud x={168} y={240} width={88} className="fill-navy-500" />
      <Rocket />
    </>
  );
}
