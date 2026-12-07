import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { ProjectsModule } from '../projects/projects.module';
import { UsersModule } from '../users/users.module';
import { CollaborationGateway } from './collaboration.gateway';

@Module({
  imports: [AuthModule, UsersModule, ProjectsModule],
  providers: [CollaborationGateway],
})
export class CollaborationModule {}
