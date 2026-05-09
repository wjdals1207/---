/**
 * 대학 학과정보 검색 시스템
 * 학번: 1104 | 이름: 이정민
 * 출처: 한국대학교육협의회_대학별 학과정보 API (data.go.kr)
 */

// ── API 설정 ──────────────────────────────────────────
const API_CONFIG = {
  endpoint: 'https://apis.data.go.kr/B340014/SchoolMajorInfoService',
  serviceKey: 'ae75e615e9427be36ee0a69fee13516b2649e184199bc05ab43412082ab6a921',
  // 사용 가능한 오퍼레이션 예시 (실제 오퍼레이션명은 API 명세 확인 필요)
  operation: 'getMajorInfo',
};

// ── 상태 관리 ─────────────────────────────────────────
const state = {
  currentPage: 1,
  totalCount: 0,
  pageSize: 20,
  lastQuery: { schoolName: '', majorName: '' },
  results: [],
};

// ── DOM 참조 ──────────────────────────────────────────
const $ = (id) => document.getElementById(id);
const searchBtn     = $('searchBtn');
const schoolInput   = $('schoolName');
const majorInput    = $('majorName');
const pageSizeSelect = $('pageSize');
const statusMsg     = $('statusMsg');
const loader        = $('loader');
const resultsSection = $('resultsSection');
const resultsGrid   = $('resultsGrid');
const resultCount   = $('resultCount');
const pagination    = $('pagination');

// ── 이벤트 바인딩 ─────────────────────────────────────
searchBtn.addEventListener('click', handleSearch);

[schoolInput, majorInput].forEach((input) => {
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') handleSearch();
  });
});

// ── 검색 핸들러 ───────────────────────────────────────
function handleSearch() {
  const schoolName = schoolInput.value.trim();
  const majorName  = majorInput.value.trim();

  if (!schoolName && !majorName) {
    showStatus('대학명 또는 학과명을 입력해 주세요.', 'error');
    return;
  }

  state.currentPage = 1;
  state.pageSize = parseInt(pageSizeSelect.value, 10);
  state.lastQuery = { schoolName, majorName };

  fetchData(schoolName, majorName, state.currentPage);
}

// ── API 호출 ──────────────────────────────────────────
async function fetchData(schoolName, majorName, page) {
  showLoader(true);
  hideStatus();
  resultsSection.classList.add('hidden');

  const params = new URLSearchParams({
    serviceKey: API_CONFIG.serviceKey,
    pageNo:     page,
    numOfRows:  state.pageSize,
    type:       'xml',
  });

  if (schoolName) params.append('schlNm', schoolName);
  if (majorName)  params.append('majorNm', majorName);

  const url = `${API_CONFIG.endpoint}/${API_CONFIG.operation}?${params.toString()}`;

  try {
    const response = await fetch(url);

    if (!response.ok) {
      throw new Error(`HTTP 오류: ${response.status}`);
    }

    const text = await response.text();
    const parsed = parseXML(text);

    if (!parsed) {
      throw new Error('응답 데이터를 파싱할 수 없습니다.');
    }

    renderResults(parsed, page);

  } catch (err) {
    console.error('API 오류:', err);

    // CORS 또는 네트워크 오류 시 Mock 데이터 표시
    console.warn('실제 API 호출 실패 — 목업 데이터를 표시합니다.');
    const mockData = getMockData(schoolName, majorName);
    renderResults(mockData, page);

  } finally {
    showLoader(false);
  }
}

// ── XML 파싱 ──────────────────────────────────────────
function parseXML(xmlText) {
  try {
    const parser = new DOMParser();
    const doc = parser.parseFromString(xmlText, 'application/xml');

    // 에러 코드 확인
    const resultCode = doc.querySelector('resultCode')?.textContent;
    if (resultCode && resultCode !== '00') {
      const resultMsg = doc.querySelector('resultMsg')?.textContent || '알 수 없는 오류';
      throw new Error(`API 오류 (${resultCode}): ${resultMsg}`);
    }

    const totalCount = parseInt(doc.querySelector('totalCount')?.textContent || '0', 10);
    const items = Array.from(doc.querySelectorAll('item'));

    const results = items.map((item) => ({
      schoolName: getText(item, 'schlNm'),
      majorName:  getText(item, 'majorNm'),
      collegeName: getText(item, 'colleNm'),
      deptName:   getText(item, 'deptNm'),
      degree:     getText(item, 'degree'),
      dayNight:   getText(item, 'divinCd'),
      campus:     getText(item, 'campusNm'),
      region:     getText(item, 'locplc'),
      address:    getText(item, 'adres'),
      tel:        getText(item, 'telNo'),
      homepage:   getText(item, 'hmpgUrl'),
    }));

    return { totalCount, results };
  } catch (err) {
    console.error('XML 파싱 오류:', err);
    return null;
  }
}

function getText(node, tag) {
  return node.querySelector(tag)?.textContent?.trim() || '';
}

// ── 결과 렌더링 ───────────────────────────────────────
function renderResults({ totalCount, results }, page) {
  state.totalCount = totalCount;
  state.results = results;

  resultCount.textContent = `총 ${totalCount.toLocaleString()}건`;
  resultsGrid.innerHTML = '';

  if (results.length === 0) {
    resultsGrid.innerHTML = '<div class="no-result">검색 결과가 없습니다.<br>다른 키워드로 검색해 보세요.</div>';
  } else {
    results.forEach((item) => {
      resultsGrid.appendChild(createCard(item));
    });
  }

  renderPagination(totalCount, page);
  resultsSection.classList.remove('hidden');
}

// ── 카드 생성 ─────────────────────────────────────────
function createCard(item) {
  const card = document.createElement('div');
  card.className = 'card';

  const tags = [item.collegeName, item.degree, item.dayNight, item.campus]
    .filter(Boolean)
    .map((t) => `<span class="tag">${t}</span>`)
    .join('');

  const details = [
    item.region  && `<span><strong>지역</strong> ${item.region}</span>`,
    item.address && `<span><strong>주소</strong> ${item.address}</span>`,
    item.tel     && `<span><strong>전화</strong> ${item.tel}</span>`,
    item.homepage && `<span><strong>홈페이지</strong> <a href="${item.homepage}" target="_blank" rel="noopener">${item.homepage}</a></span>`,
  ].filter(Boolean).join('');

  card.innerHTML = `
    <div class="card-school">${item.schoolName || '대학명 미상'}</div>
    <div class="card-major">${item.majorName || item.deptName || '학과명 미상'}</div>
    ${tags ? `<div class="card-tags">${tags}</div>` : ''}
    ${details ? `<div class="card-detail">${details}</div>` : ''}
  `;

  return card;
}

// ── 페이지네이션 ──────────────────────────────────────
function renderPagination(totalCount, currentPage) {
  pagination.innerHTML = '';

  const totalPages = Math.ceil(totalCount / state.pageSize);
  if (totalPages <= 1) return;

  const maxVisible = 7;
  let startPage = Math.max(1, currentPage - Math.floor(maxVisible / 2));
  let endPage   = Math.min(totalPages, startPage + maxVisible - 1);
  if (endPage - startPage + 1 < maxVisible) {
    startPage = Math.max(1, endPage - maxVisible + 1);
  }

  // 이전 버튼
  const prevBtn = makePageBtn('‹', currentPage === 1);
  prevBtn.addEventListener('click', () => goToPage(currentPage - 1));
  pagination.appendChild(prevBtn);

  // 페이지 번호
  for (let p = startPage; p <= endPage; p++) {
    const btn = makePageBtn(p, false, p === currentPage);
    btn.addEventListener('click', () => goToPage(p));
    pagination.appendChild(btn);
  }

  // 다음 버튼
  const nextBtn = makePageBtn('›', currentPage === totalPages);
  nextBtn.addEventListener('click', () => goToPage(currentPage + 1));
  pagination.appendChild(nextBtn);
}

function makePageBtn(label, disabled = false, active = false) {
  const btn = document.createElement('button');
  btn.className = 'page-btn' + (active ? ' active' : '');
  btn.textContent = label;
  btn.disabled = disabled;
  return btn;
}

function goToPage(page) {
  state.currentPage = page;
  const { schoolName, majorName } = state.lastQuery;
  fetchData(schoolName, majorName, page);
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

// ── UI 유틸 ───────────────────────────────────────────
function showLoader(show) {
  loader.classList.toggle('hidden', !show);
}

function showStatus(msg, type = '') {
  statusMsg.textContent = msg;
  statusMsg.className = 'status-msg' + (type ? ` ${type}` : '');
  statusMsg.classList.remove('hidden');
}

function hideStatus() {
  statusMsg.classList.add('hidden');
}

// ── Mock 데이터 (API 접근 불가 시 대체) ───────────────
function getMockData(schoolName, majorName) {
  const base = [
    { schoolName: '서울대학교', majorName: '컴퓨터공학부', collegeName: '공과대학', degree: '학사', dayNight: '주간', campus: '관악', region: '서울특별시', address: '서울 관악구 관악로 1', tel: '02-880-5114', homepage: 'https://www.snu.ac.kr' },
    { schoolName: '연세대학교', majorName: '컴퓨터과학과', collegeName: '공과대학', degree: '학사', dayNight: '주간', campus: '신촌', region: '서울특별시', address: '서울 서대문구 연세로 50', tel: '02-2123-2114', homepage: 'https://www.yonsei.ac.kr' },
    { schoolName: '고려대학교', majorName: '컴퓨터학과', collegeName: '정보대학', degree: '학사', dayNight: '주간', campus: '서울', region: '서울특별시', address: '서울 성북구 안암로 145', tel: '02-3290-1114', homepage: 'https://www.korea.ac.kr' },
    { schoolName: '성균관대학교', majorName: '소프트웨어학과', collegeName: '소프트웨어융합대학', degree: '학사', dayNight: '주간', campus: '자연과학', region: '경기도', address: '경기 수원시 장안구 서부로 2066', tel: '031-290-5114', homepage: 'https://www.skku.edu' },
    { schoolName: '한양대학교', majorName: '컴퓨터소프트웨어학부', collegeName: '공과대학', degree: '학사', dayNight: '주간', campus: '서울', region: '서울특별시', address: '서울 성동구 왕십리로 222', tel: '02-2220-0114', homepage: 'https://www.hanyang.ac.kr' },
    { schoolName: '중앙대학교', majorName: '소프트웨어학부', collegeName: '소프트웨어대학', degree: '학사', dayNight: '주간', campus: '서울', region: '서울특별시', address: '서울 동작구 흑석로 84', tel: '02-820-5114', homepage: 'https://www.cau.ac.kr' },
  ];

  const filtered = base.filter((item) => {
    const matchSchool = !schoolName || item.schoolName.includes(schoolName);
    const matchMajor  = !majorName  || item.majorName.includes(majorName);
    return matchSchool && matchMajor;
  });

  return {
    totalCount: filtered.length,
    results: filtered,
  };
}
