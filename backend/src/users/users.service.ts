import { ConflictException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User } from './entities/user.entity';

const AVATAR_PALETTE = [
  '#6366f1',
  '#ec4899',
  '#14b8a6',
  '#f59e0b',
  '#3b82f6',
  '#8b5cf6',
  '#10b981',
  '#f97316',
];

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User)
    private readonly usersRepo: Repository<User>,
  ) {}

  async create(email: string, username: string, passwordHash: string): Promise<User> {
    const existingEmail = await this.usersRepo.findOne({ where: { email } });
    if (existingEmail) {
      throw new ConflictException('An account with this email already exists');
    }

    const existingUsername = await this.usersRepo.findOne({ where: { username } });
    if (existingUsername) {
      throw new ConflictException('This username is already taken');
    }

    const avatarColor =
      AVATAR_PALETTE[Math.floor(Math.random() * AVATAR_PALETTE.length)];

    const user = this.usersRepo.create({
      email,
      username,
      passwordHash,
      avatarColor,
    });
    return this.usersRepo.save(user);
  }

  async findByEmailWithPassword(email: string): Promise<User | null> {
    return this.usersRepo
      .createQueryBuilder('user')
      .addSelect('user.passwordHash')
      .where('LOWER(user.email) = LOWER(:email)', { email })
      .getOne();
  }

  async findById(id: string): Promise<User | null> {
    return this.usersRepo.findOne({ where: { id } });
  }
}
