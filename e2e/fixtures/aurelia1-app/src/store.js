export const initialState = { todos: [], filter: 'all' };

export function addTodo(state, text) {
  return { ...state, todos: [...state.todos, { id: state.todos.length + 1, text }] };
}

export function toggleFilter(state) {
  return { ...state, filter: state.filter === 'all' ? 'open' : 'all' };
}
