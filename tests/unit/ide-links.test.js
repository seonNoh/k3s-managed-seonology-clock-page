import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';

import { DEFAULT_IDE_LINKS, getSafeLaunchUrl } from '../../src/features/dashboard/ideLinks.js';

const require = createRequire(import.meta.url);
const server = require('../../api/domains/ide-links/ide-links.js');

describe('IDE 숏컷 링크 정책', () => {
  it('앱 실행 링크와 HTTP(S)는 허용하고 스크립트·로컬 스킴은 막는다', () => {
    for (const policy of [getSafeLaunchUrl, server.normalizeLaunchUrl]) {
      expect(policy('vscode://')).toBe('vscode://');
      expect(policy('jetbrains://idea/')).toBe('jetbrains://idea/');
      expect(policy('cursor://file/tmp')).toBe('cursor://file/tmp');
      expect(policy('https://vscode.dev')).toBe('https://vscode.dev');
      expect(policy('javascript:alert(1)')).toBeNull();
      expect(policy('JavaScript:alert(1)')).toBeNull();
      expect(policy('data:text/html,x')).toBeNull();
      expect(policy('file:///etc/passwd')).toBeNull();
      expect(policy('vbscript:x')).toBeNull();
      expect(policy('https://u:p@example.com')).toBeNull();
      expect(policy('vscode')).toBeNull();
    }
  });

  it('클라이언트와 서버의 기본 목록이 같다', () => {
    expect(DEFAULT_IDE_LINKS.map(({ name, url }) => ({ name, url })))
      .toEqual(server.DEFAULT_IDE_LINKS.map(({ name, url }) => ({ name, url })));
  });

  it('저장 입력은 잘못된 항목이 하나라도 있으면 거부한다', () => {
    expect(server.parseIdeLinksInput([{ id: 'a', name: 'Code', url: 'vscode://' }]).links).toHaveLength(1);
    expect(server.parseIdeLinksInput([{ id: 'a', name: 'X', url: 'javascript:1' }]).error).toBeTruthy();
    expect(server.parseIdeLinksInput([{ id: 'a', name: '', url: 'vscode://' }]).error).toBeTruthy();
    expect(server.parseIdeLinksInput(Array.from({ length: 13 }, (_, i) => ({ name: `n${i}`, url: 'vscode://' }))).error).toBeTruthy();
    expect(server.parseIdeLinksInput('x').error).toBeTruthy();
  });
});
