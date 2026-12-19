/** Racers: a race car at speed on the late-afternoon road, the child's helmet in the cockpit. */
export function RaceCarScene() {
  return (
    <>
      <circle cx={252} cy={82} r={34} className="fill-gold-soft" opacity={0.45} />
      <circle cx={252} cy={82} r={22} className="fill-gold-soft" />
      <rect x={0} y={204} width={320} height={36} className="fill-navy-800" />
      <path d="M0 222H320" className="stroke-white" strokeWidth={4} strokeDasharray="20 16" />
      <path d="M44 150H16M36 168H4M42 186H20" className="stroke-white" strokeWidth={5} strokeLinecap="round" />
      {/* The helmet first, so the car's body hides its lower half. */}
      <circle cx={156} cy={130} r={15} className="fill-white" />
      <rect x={156} y={122} width={15} height={9} rx={4} className="fill-navy-800" />
      {/* The spoiler and the body. */}
      <path
        d="M58 162 50 138H78L82 160ZM58 192V174q0-9 9-11l45-6 20-16q6-6 16-6h21q10 0 16 8l12 14 50 6q18 3 20 17v12Z"
        className="fill-navy-800"
      />
      <path d="M70 178H258" className="stroke-gold" strokeWidth={6} strokeLinecap="round" />
      <path d="M79 194a19 19 0 1 0 38 0a19 19 0 1 0 -38 0M209 194a19 19 0 1 0 38 0a19 19 0 1 0 -38 0" className="fill-navy-950" />
      <path d="M91 194a7 7 0 1 0 14 0a7 7 0 1 0 -14 0M221 194a7 7 0 1 0 14 0a7 7 0 1 0 -14 0" className="fill-gold" />
    </>
  );
}
