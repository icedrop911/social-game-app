import React from 'react';

const GAME_PHOTO='https://images.unsplash.com/photo-1759868937448-423d3c7c8133?auto=format&fit=crop&fm=jpg&ixid=NHwxMjA3fDA%3D&ixlib=rb-4.1.0&q=85&w=2200';

export default function ImmersiveScene({variant='home'}){
  return (
    <div className={'gc-3d-scene gc-3d-scene-'+variant} aria-label="Real friends enjoying a game together">
      <img
        className="gc-3d-scene-photo"
        src={GAME_PHOTO}
        alt="Friends gathered around a table playing a card game together"
        loading={variant==='game'?'eager':'lazy'}
        decoding="async"
      />
      <div className="gc-3d-scene-shade" aria-hidden="true"/>
      <span className="gc-3d-scene-label">{variant==='game'?'LIVE GAME SPACE':'GOOD COMPANY · REAL MOMENTS'}</span>
    </div>
  );
}
