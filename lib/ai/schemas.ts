import { z } from 'zod';

export const StructureReplySchema = z.object({
  labels: z.array(
    z.object({
      line: z.number().int().positive(),
      type: z.enum([
        'title',
        'subtitle',
        'sectionBar',
        'question',
        'instruction',
        'paragraph',
        'listItem',
        'tableRow',
        'note',
      ]),
    })
  ),
});

export const GeneratedQuestionSchema = z.object({
  label: z.string(),
  text: z.string(),
  marks: z.number().nonnegative().optional(),
  answerLines: z.number().int().min(1).max(30).optional(),
});

export const GenerateAssignmentSchema = z.object({
  title: z.string(),
  subtitle: z.string().optional(),
  totalMarks: z.number().nonnegative(),
  sections: z.array(
    z.object({
      heading: z.string(),
      instruction: z.string().optional(),
      questions: z.array(GeneratedQuestionSchema),
    })
  ),
});

export const AddQuestionsSchema = z.object({
  questions: z.array(GeneratedQuestionSchema).min(1),
});

export const RewriteReplySchema = z.object({
  rewritten: z.string().min(1),
  summaryOfChanges: z.string().optional(),
});

export const DiagramReplySchema = z.object({
  mermaid: z.string().min(1),
  caption: z.string().optional(),
});

export type StructureReply = z.infer<typeof StructureReplySchema>;
export type GenerateAssignmentReply = z.infer<typeof GenerateAssignmentSchema>;
export type AddQuestionsReply = z.infer<typeof AddQuestionsSchema>;
export type RewriteReply = z.infer<typeof RewriteReplySchema>;
export type DiagramReply = z.infer<typeof DiagramReplySchema>;
