// Two-step flow: 'question' -> (only if correct) 'mode_action' -> next question.
export type SessionPhase = 'question' | 'mode_action';

export interface AnswerFeedback {
  correct: boolean;
  points: number;
  flaggedFast: boolean;
  selectedOptionId?: string;
  message?: string;
}
