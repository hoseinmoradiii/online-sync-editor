import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { User } from '../../users/entities/user.entity';
import { ProjectCollaborator } from './project-collaborator.entity';
import { ProjectFile } from './project-file.entity';

@Entity('projects')
export class Project {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ length: 120 })
  name: string;

  @Column({ type: 'text', default: '' })
  description: string;

  @Column({ length: 40, default: 'web' })
  template: string;

  @Column({ name: 'share_token', unique: true, length: 64 })
  shareToken: string;

  @Column({ name: 'is_live_shared', default: true })
  isLiveShared: boolean;

  @Column({ name: 'owner_id' })
  ownerId: string;

  @ManyToOne(() => User, (user) => user.ownedProjects, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'owner_id' })
  owner: User;

  @OneToMany(() => ProjectFile, (file) => file.project, { cascade: true })
  files: ProjectFile[];

  @OneToMany(() => ProjectCollaborator, (collab) => collab.project, {
    cascade: true,
  })
  collaborators: ProjectCollaborator[];

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}
