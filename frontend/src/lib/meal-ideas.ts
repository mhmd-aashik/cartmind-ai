import type { MealIdea } from '@/lib/types';

export const mealIdeas: MealIdea[] = [
  {
    id: 'biryani',
    title: 'Chicken biryani',
    description: 'A fragrant feast for six people.',
    prompt: 'I want to cook chicken biryani for six people.',
    image: '/images/biryani.jpg',
  },
  {
    id: 'pasta',
    title: 'Pasta night',
    description: 'A cozy pasta dinner for four under AED 50.',
    prompt: 'Make pasta for four people under AED 50.',
    image: '/images/pasta.jpg',
  },
  {
    id: 'groceries',
    title: 'Weekly groceries',
    description: 'A balanced weekly basket for two.',
    prompt: 'Build a weekly grocery list for two people.',
    image: '/images/groceries.jpg',
  },
  {
    id: 'budget',
    title: 'Budget meals',
    description: 'Three dinner ideas under AED 75.',
    prompt: 'Suggest three budget dinners under AED 75.',
    image: '/images/budget.jpg',
  },
];
