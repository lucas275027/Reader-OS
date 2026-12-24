import { taskReturnTarget } from './taskFocus';
declare const it: any, expect: any;
it('returns a task opened by a menu to its connected trigger, not the disappearing item', () => {
  const trigger = document.createElement('button'),
    item = document.createElement('div');
  item.setAttribute('role', 'menuitem');
  document.body.append(trigger, item);
  expect(taskReturnTarget(item, trigger)).toBe(trigger);
  trigger.remove();
  item.remove();
});
it('prefers a directly focused button and rejects detached menu origins', () => {
  const direct = document.createElement('button'),
    old = document.createElement('button');
  document.body.append(direct);
  expect(taskReturnTarget(direct, old)).toBe(direct);
  expect(taskReturnTarget(document.body, old)).toBe(null);
  direct.remove();
});
