export interface Goal {
  id: string;
  userId?: string;
  title: string;
  target: number;
  saved: number;
  targetAmount?: number;
  currentAmount?: number;
  category?: string;
  emoji?: string;
  image: string;
  monthly: number;
  etaMonths: number;
  tone: string;
  deadline?: string;
  description?: string;
  status?: string;
  isCompleted?: boolean;
  isDemo?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface CreateGoalPayload {
  title: string;
  target: number;
  targetAmount?: number;
  saved?: number;
  currentAmount?: number;
  category?: string;
  deadline?: string;
  monthly?: number;
  monthlyPace?: number;
  description?: string;
  tone?: string;
  image?: string;
  emoji?: string;
}

export interface UpdateGoalPayload {
  title?: string;
  target?: number;
  targetAmount?: number;
  saved?: number;
  currentAmount?: number;
  category?: string;
  deadline?: string;
  monthly?: number;
  monthlyPace?: number;
  description?: string;
  tone?: string;
  image?: string;
  emoji?: string;
  isCompleted?: boolean;
}

export interface NewGoalInput {
  name: string;
  target: number;
  by: string;
  category: string;
  monthlyPace: number;
  image?: string;
  tone?: string;
}
