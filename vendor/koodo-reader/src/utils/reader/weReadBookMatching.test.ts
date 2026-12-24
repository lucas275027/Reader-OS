import {matchWeReadBooks} from './weReadBookMatching';

declare const it: any;
declare const expect: any;
const remote = {key:'remote', bookId:'wx', title:'《以利为利：财政关系与地方政府行为》', author:'周飞舟'};
const local = {md5:'a'.repeat(32), name:'以利为利', author:'周飞舟'};

it('links a unique local title and author despite a missing subtitle', () => {
  expect(matchWeReadBooks([remote], [local], [])).toEqual([{bookId:'wx', localMd5:local.md5}]);
});

it('leaves duplicate editions, different authors, conflicting subtitles and existing links alone', () => {
  expect(matchWeReadBooks([remote], [local, {...local, md5:'b'.repeat(32)}], [])).toEqual([]);
  expect(matchWeReadBooks([remote], [{...local, author:'另一作者'}], [])).toEqual([]);
  expect(matchWeReadBooks([remote], [{...local, name:'以利为利：不同的副标题'}], [])).toEqual([]);
  expect(matchWeReadBooks([remote, {...remote, bookId:'other', title:'以利为利：别的版本'}], [local], [])).toEqual([]);
  expect(matchWeReadBooks([remote], [local], [{localMd5:local.md5,bookId:'other'}])).toEqual([]);
});
