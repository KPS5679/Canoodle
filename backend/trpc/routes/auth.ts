import * as z from 'zod';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { createTRPCRouter, publicProcedure } from '../create-context';
import { getDb } from '@/backend/db';
import type { User } from '@/types';

const JWT_SECRET = process.env.JWT_SECRET || 'shagmaps-secret-key-change-in-production';

interface DbUser {
  id: string;
  username: string;
  email: string;
  password: string;
  bio: string;
  profileImage: string | null;
  shagsCount: number;
  singlePlayerCount: number;
  starRatings: {
    one: number;
    two: number;
    three: number;
    four: number;
    five: number;
  };
  isPrivate: boolean;
  [key: string]: unknown;
}

type CreateUserData = Omit<DbUser, 'id'>;

export const authRouter = createTRPCRouter({
  signup: publicProcedure
    .input(
      z.object({
        email: z.string().email(),
        username: z.string().min(3),
        password: z.string().min(6),
      })
    )
    .mutation(async ({ input }) => {
      try {
        console.log('Starting signup process for:', input.email);
        const db = await getDb();
        console.log('Database connection established');

        const existingEmail = await db.query<DbUser[][]>(
          'SELECT * FROM users WHERE email = $email',
          { email: input.email }
        );
        console.log('Checked existing email:', existingEmail);

        if (existingEmail[0] && existingEmail[0].length > 0) {
          throw new Error('Email already registered');
        }

        const existingUsername = await db.query<DbUser[][]>(
          'SELECT * FROM users WHERE username = $username',
          { username: input.username }
        );
        console.log('Checked existing username:', existingUsername);

        if (existingUsername[0] && existingUsername[0].length > 0) {
          throw new Error('Username already taken');
        }

        console.log('Hashing password...');
        const hashedPassword = await bcrypt.hash(input.password, 10);

        console.log('Creating user in database...');
        const randomId = crypto.randomUUID().replace(/-/g, '').slice(0, 16);
        const userId = `users:${randomId}`;
        console.log('Generated user ID:', userId);
        
        const userData: CreateUserData = {
          username: input.username,
          email: input.email,
          password: hashedPassword,
          bio: '',
          profileImage: null,
          shagsCount: 0,
          singlePlayerCount: 0,
          starRatings: { one: 0, two: 0, three: 0, four: 0, five: 0 },
          isPrivate: false,
        };
        
        const createdResult = await db.create(userId, userData);
        console.log('User created:', createdResult);
        
        const createdUser = Array.isArray(createdResult) ? createdResult[0] : createdResult;

        if (!createdUser || !createdUser.id) {
          throw new Error('Failed to create user');
        }
        
        const newUser: DbUser = {
          id: String(createdUser.id),
          username: createdUser.username as string,
          email: createdUser.email as string,
          password: createdUser.password as string,
          bio: createdUser.bio as string,
          profileImage: createdUser.profileImage as string | null,
          shagsCount: createdUser.shagsCount as number,
          singlePlayerCount: createdUser.singlePlayerCount as number,
          starRatings: createdUser.starRatings as { one: number; two: number; three: number; four: number; five: number },
          isPrivate: createdUser.isPrivate as boolean,
        };

        console.log('Generating JWT token...');
        const token = jwt.sign({ userId: newUser.id }, JWT_SECRET, {
          expiresIn: '30d',
        });

        const user: User = {
          id: newUser.id,
          username: newUser.username,
          email: newUser.email,
          bio: newUser.bio,
          profileImage: newUser.profileImage,
          shagsCount: newUser.shagsCount,
          singlePlayerCount: newUser.singlePlayerCount,
          starRatings: newUser.starRatings,
          isPrivate: newUser.isPrivate,
        };

        console.log('Signup successful for user:', user.id);
        return { user, token };
      } catch (error) {
        console.error('Signup error:', error);
        if (error instanceof Error) {
          throw error;
        }
        throw new Error('Failed to create account');
      }
    }),

  login: publicProcedure
    .input(
      z.object({
        email: z.string().email(),
        password: z.string(),
      })
    )
    .mutation(async ({ input }) => {
      try {
        console.log('Starting login process for:', input.email);
        const db = await getDb();

        const result = await db.query<DbUser[][]>(
          'SELECT * FROM users WHERE email = $email',
          { email: input.email }
        );

        const dbUser = result[0]?.[0];

        if (!dbUser) {
          throw new Error('Invalid email or password');
        }

        const isValidPassword = await bcrypt.compare(input.password, dbUser.password);

        if (!isValidPassword) {
          throw new Error('Invalid email or password');
        }

        const token = jwt.sign({ userId: dbUser.id }, JWT_SECRET, {
          expiresIn: '30d',
        });

        const user: User = {
          id: dbUser.id,
          username: dbUser.username,
          email: dbUser.email,
          bio: dbUser.bio,
          profileImage: dbUser.profileImage,
          shagsCount: dbUser.shagsCount,
          singlePlayerCount: dbUser.singlePlayerCount,
          starRatings: dbUser.starRatings,
          isPrivate: dbUser.isPrivate,
        };

        console.log('Login successful for user:', user.id);
        return { user, token };
      } catch (error) {
        console.error('Login error:', error);
        if (error instanceof Error) {
          throw error;
        }
        throw new Error('Failed to login');
      }
    }),

  getCurrentUser: publicProcedure
    .input(z.object({ token: z.string() }))
    .query(async ({ input }) => {
      try {
        const decoded = jwt.verify(input.token, JWT_SECRET) as { userId: string };
        const db = await getDb();

        const result = await db.query<DbUser[][]>(
          'SELECT * FROM users WHERE id = $userId',
          { userId: decoded.userId }
        );

        const dbUser = result[0]?.[0];

        if (!dbUser) {
          throw new Error('User not found');
        }

        const user: User = {
          id: dbUser.id,
          username: dbUser.username,
          email: dbUser.email,
          bio: dbUser.bio,
          profileImage: dbUser.profileImage,
          shagsCount: dbUser.shagsCount,
          singlePlayerCount: dbUser.singlePlayerCount,
          starRatings: dbUser.starRatings,
          isPrivate: dbUser.isPrivate,
        };

        return user;
      } catch {
        throw new Error('Invalid or expired token');
      }
    }),
});
