import ReadingSwitches from '../../components/readerSettings/settingSwitch/component';
declare const it: any, jest: any, expect: any;
const mockConfig: any = {
  isHideBackground: 'yes',
  isShowPageBorder: 'no'
};
jest.mock('../../assets/lib/kookit-extra-browser.min', () => ({
  ConfigService: {
    getReaderConfig: (key: string) => mockConfig[key] || '',
    setReaderConfig: (key: string, value: string) => {
      mockConfig[key] = value;
    },
    getAllListConfig: () => []
  }
}));
jest.mock('../../constants/dropdownList', () => ({
  wordFrequencyList: []
}));
jest.mock('../../constants/settingList', () => ({
  readerSettingList: [{
    title: 'Show page border',
    propName: 'isShowPageBorder',
    isPDF: true
  }]
}));
jest.mock('../../utils/common', () => ({
  detectLocalLanguage: () => 'en'
}));
jest.mock('../../utils/file/bookUtil', () => ({
  __esModule: true,
  default: {
    reloadBooks: () => {}
  }
}));
function instance(rendition?: any) {
  const props: any = {
    currentBook: {
      key: 'a',
      format: 'EPUB'
    },
    htmlBook: rendition ? {
      key: 'a',
      rendition
    } : null,
    t: (v: string) => v,
    renderBookFunc: jest.fn(),
    handleHideBackground: jest.fn(),
    handleShowBorder: jest.fn()
  };
  const component = new (ReadingSwitches as any)(props);
  component.setState = (next: any) => {
    component.state = {
      ...component.state,
      ...next
    };
  };
  return component;
}
it('enabling page border sets rather than toggles an already hidden paper background', async () => {
  const component = instance();
  await component.applyFlag('isShowPageBorder', true);
  expect(mockConfig.isHideBackground).toBe('yes');
  expect(component.state.isHideBackground).toBe(true);
  expect(mockConfig.isShowPageBorder).toBe('yes');
  expect(component.props.handleHideBackground).toHaveBeenCalledWith(true);
});
it('language detection removes only its rendered listener on close and does not duplicate on reopen', async () => {
  const other = () => {},
    callbacks = {
      base: {
        rendered: ([other] as any[])
      }
    },
    rendition = {
      callbacks,
      on: (name: string, fn: any) => callbacks.base.rendered.push(fn),
      audioText: async () => ['sample']
    };
  const first = instance(rendition);
  first.componentDidMount();
  expect(callbacks.base.rendered).toHaveLength(2);
  first.componentWillUnmount();
  expect(callbacks.base.rendered).toEqual([other]);
  const second = instance(rendition);
  second.componentDidMount();
  expect(callbacks.base.rendered).toHaveLength(2);
  second.componentWillUnmount();
  expect(callbacks.base.rendered).toEqual([other]);
});
