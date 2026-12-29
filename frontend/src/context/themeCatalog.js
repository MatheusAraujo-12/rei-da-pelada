export const THEMES=[
  {id:'champions',name:'Clássico esportivo',detail:'Verde e dourado',colors:['#2c5638','#f6cb58']},
  {id:'classic-dark',name:'Arena azul',detail:'Azul-marinho e ciano',colors:['#29415c','#7ed8f4']},
  {id:'aurora',name:'Aurora',detail:'Violeta e lavanda',colors:['#433159','#d1b6ff']},
];
export const DEFAULT_THEME='champions';
export const normalizeTheme=value=>THEMES.some(theme=>theme.id===value)?value:DEFAULT_THEME;
