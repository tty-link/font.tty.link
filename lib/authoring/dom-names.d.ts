/* 정적 출력과 조합기, 제작 모듈은 문서 없이도 쓰지만 선언에는 문서 형식의 이름이 나온다. `lib`에 DOM이 없는 프로젝트에서도
 * 선언이 읽히게 그 이름만 빈 형식으로 둔다. DOM이나 Node의 형식이 있으면 표준 선언에 합쳐져 달라지는 것이 없다. 뿌리와 작업실의 선언도
 * 이 파일을 읽는다. */
interface AbstractRange {}
interface CustomEvent<T = any> {}
interface Document {}
interface DocumentFragment {}
interface Element {}
interface HTMLElement {}
interface HTMLIFrameElement {}
interface HTMLInputElement {}
interface HTMLTextAreaElement {}
interface Node {}
interface ParentNode {}
interface ShadowRoot {}
interface URL {}
