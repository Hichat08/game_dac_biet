
import React, { useState, useEffect } from 'react';

interface Dice3DProps {
  value: number;
  rolling: boolean;
  colorClass?: string;
  delay?: number;
}

const Dice3D: React.FC<Dice3DProps> = ({ value, rolling, colorClass = "bg-white", delay = 0 }) => {
  const [rotation, setRotation] = useState({ x: 0, y: 0 });

  const rotations: Record<number, { x: number; y: number }> = {
    1: { x: 0, y: 0 },
    2: { x: 0, y: 180 },
    3: { x: 0, y: -90 },
    4: { x: 0, y: 90 },
    5: { x: -90, y: 0 },
    6: { x: 90, y: 0 },
  };

  useEffect(() => {
    if (rolling) {
      const timeout = setTimeout(() => {
        const randomX = Math.floor(Math.random() * 1080) + 720;
        const randomY = Math.floor(Math.random() * 1080) + 720;
        setRotation({ x: randomX, y: randomY });
      }, delay);
      return () => clearTimeout(timeout);
    } else {
      setRotation(rotations[value] || rotations[1]);
    }
  }, [rolling, value, delay]);

  const Dot: React.FC<{ pos: number }> = ({ pos }) => (
    <div className="dot" style={{ gridArea: `area-${pos}` }}></div>
  );

  const Side: React.FC<{ num: number }> = ({ num }) => {
    const dotPatterns: Record<number, number[]> = {
      1: [5],
      2: [1, 9],
      3: [1, 5, 9],
      4: [1, 3, 7, 9],
      5: [1, 3, 5, 7, 9],
      6: [1, 3, 4, 6, 7, 9],
    };

    return (
      <div className={`dice-side side-${num} ${colorClass} border-black border-opacity-5`}>
        <div className="dots-grid" style={{ 
          display: 'grid', 
          gridTemplateAreas: '"area-1 area-2 area-3" "area-4 area-5 area-6" "area-7 area-8 area-9"' 
        }}>
          {dotPatterns[num].map(p => <Dot key={p} pos={p} />)}
        </div>
      </div>
    );
  };

  return (
    <div className="dice-container p-1 flex justify-center items-center">
      <div 
        className="dice" 
        style={{ 
          transform: `rotateX(${rotation.x}deg) rotateY(${rotation.y}deg)`,
          transition: rolling ? `transform 0.1s linear` : 'transform 1.2s cubic-bezier(0.175, 0.885, 0.32, 1.275)'
        }}
      >
        {[1,2,3,4,5,6].map(n => <Side key={n} num={n} />)}
      </div>
    </div>
  );
};

export default Dice3D;
