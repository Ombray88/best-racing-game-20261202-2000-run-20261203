export const CONFIG = {
  STEP: 1 / 60,
  CANVAS_WIDTH: 1280,
  CANVAS_HEIGHT: 720,
  WORLD_WIDTH: 2600,
  WORLD_HEIGHT: 1800,
  LAPS: 3,
  ROAD_HALF_WIDTH: 70,
  
  // Physics
  MAX_SPEED_ROAD: 620,
  MAX_SPEED_OFFROAD: 220,
  ACCELERATION: 480,
  BRAKING: 900,
  REVERSE_MAX: 180,
  STEERING_RATE: 2.6,
  GRIP_ROAD: 6.0,
  GRIP_OFFROAD: 3.0,
  OFFROAD_DRAG: 0.85,
  SOFT_WALL_BUFFER: 40,
  SOFT_WALL_SPEED_PENALTY: 0.5,

  // Control points for track (Catmull-Rom)
  CONTROL_POINTS: [
    [1300, 300],
    [1750, 280],
    [2150, 450],
    [2300, 800],
    [2200, 1150],
    [2350, 1450],
    [1950, 1620],
    [1500, 1500],
    [1150, 1650],
    [700, 1550],
    [450, 1250],
    [550, 900],
    [350, 600],
    [700, 350]
  ],

  OPPONENT_BASE_SPEEDS: [580, 560, 540],

  COLORS: {
    SAND: '#d9a05b',
    ROCK: '#8a5a3b',
    ASPHALT: '#3c3f46',
    CURB_LIGHT: '#eeeeee',
    CURB_DARK: '#cc2222',
    PLAYER: '#e63946',
    OPPONENTS: ['#457b9d', '#2a9d8f', '#e9c46a']
  },

  BEST_KEY: 'canyon-rush-gp-best'
};
