import { CLASSIC_ACADEMIC_THEME } from './defaultTheme';
import type { AssignmentDoc, TemplateRecord } from './types';

export const SAMPLE_RAW_ASSIGNMENT = `ASSIGNMENT NO. 7
PROFESSIONAL COMMUNICATION & SOFT SKILLS
Name: _______________   Roll No: ___________   Division: _____

Total Marks: 15

Section A: Short Answer Questions
Instruction: Answer each question clearly in the space provided.

Q.1 Define active listening and list two barriers to effective communication. [3 marks]

Q.2 Explain the 7 Cs of professional communication with one practical example. (80-100 words) [5 marks]

Section B: Workplace Correspondence
Situation: Your department lab projector has been malfunctioning for three days before project presentations.

Q.3 Write a formal email to the Lab Coordinator requesting urgent repair. (100-120 words) [7 marks]
Subject: Request for Urgent Repair of Seminar Hall Projector
Dear Sir/Madam,
Yours faithfully,
`;

export function createBlankWorksheet(id: string, title = 'Untitled Worksheet'): AssignmentDoc {
  return {
    schemaVersion: 1,
    id,
    mode: 'worksheet',
    meta: { title, totalMarks: 20 },
    theme: structuredClone(CLASSIC_ACADEMIC_THEME),
    blocks: [
      { id: `${id}-b1`, type: 'title', runs: [{ text: title.toUpperCase(), bold: true }] },
      { id: `${id}-b2`, type: 'studentDetails', fields: ['Name', 'Roll No.', 'Class / Div', 'Date'] },
      { id: `${id}-b3`, type: 'sectionBar', runs: [{ text: 'Section A', bold: true }] },
      {
        id: `${id}-b4`,
        type: 'question',
        label: 'Q.1',
        marks: 5,
        runs: [{ text: 'Write your first question here.' }],
        children: [{ id: `${id}-b5`, type: 'answer', kind: 'lines', lines: 4 }],
      },
    ],
    assets: {},
  };
}

export function createGuidelineTemplate(id: string): AssignmentDoc {
  return {
    schemaVersion: 1,
    id,
    mode: 'guideline',
    meta: { title: 'Assignment Guidelines', number: '10' },
    theme: structuredClone(CLASSIC_ACADEMIC_THEME),
    blocks: [
      { id: `${id}-b1`, type: 'title', runs: [{ text: 'ASSIGNMENT NO. 10: PROJECT GUIDELINES', bold: true }] },
      { id: `${id}-b2`, type: 'subtitle', runs: [{ text: 'Submission & Evaluation Instructions' }] },
      {
        id: `${id}-b3`,
        type: 'box',
        variant: 'note',
        paragraphs: [[{ text: 'Note: ', bold: true }, { text: 'Read all instructions carefully before beginning your presentation.' }]],
      },
      { id: `${id}-b4`, type: 'sectionBar', runs: [{ text: 'Part 1: Deliverables', bold: true }] },
      {
        id: `${id}-b5`,
        type: 'list',
        ordered: true,
        items: [
          { label: '1.', level: 0, runs: [{ text: 'Submit a 6-slide presentation deck in PDF format.' }] },
          { label: '2.', level: 0, runs: [{ text: 'Prepare a 5-minute team pitch followed by 2 minutes of Q&A.' }] },
        ],
      },
    ],
    assets: {},
  };
}

export function getBuiltinTemplates(): TemplateRecord[] {
  const now = Date.now();
  return [
    {
      id: 'tpl-blank-worksheet',
      name: 'Blank Worksheet',
      description: 'Clean A4 worksheet with student details and answer lines.',
      doc: createBlankWorksheet('tpl-blank-worksheet', 'ASSIGNMENT NO. 1'),
      createdAt: now,
    },
    {
      id: 'tpl-guideline-sheet',
      name: 'Guideline Sheet',
      description: 'Instructions-only sheet with no student writing areas.',
      doc: createGuidelineTemplate('tpl-guideline-sheet'),
      createdAt: now,
    },
    {
      id: 'tpl-lab-practical',
      name: 'Lab Practical Sheet',
      description: 'Aim, apparatus table, procedure list, and observation box.',
      doc: {
        schemaVersion: 1,
        id: 'tpl-lab-practical',
        mode: 'worksheet',
        meta: { title: 'EXPERIMENT NO. 1', subject: 'Laboratory Practical', totalMarks: 10 },
        theme: structuredClone(CLASSIC_ACADEMIC_THEME),
        blocks: [
          { id: 'lab-1', type: 'title', runs: [{ text: 'EXPERIMENT NO. 1', bold: true }] },
          { id: 'lab-2', type: 'studentDetails', fields: ['Student Name', 'PRN / Roll No', 'Batch', 'Date'] },
          { id: 'lab-3', type: 'sectionBar', runs: [{ text: 'Aim & Objectives', bold: true }] },
          { id: 'lab-4', type: 'paragraph', runs: [{ text: 'State the aim of the experiment here.' }] },
          {
            id: 'lab-5',
            type: 'table',
            widths: [15, 45, 40],
            header: ['Sr. No.', 'Component / Apparatus', 'Specification'],
            rows: [
              [{ paragraphs: [[{ text: '1' }]] }, { paragraphs: [[{ text: '' }]] }, { paragraphs: [[{ text: '' }]] }],
              [{ paragraphs: [[{ text: '2' }]] }, { paragraphs: [[{ text: '' }]] }, { paragraphs: [[{ text: '' }]] }],
            ],
            repeatHeader: true,
          },
          { id: 'lab-6', type: 'sectionBar', runs: [{ text: 'Observations & Conclusion', bold: true }] },
          { id: 'lab-7', type: 'answer', kind: 'lines', lines: 6 },
        ],
        assets: {},
      },
      createdAt: now,
    },
  ];
}
