package com.converge.v2;

import com.converge.security.SharedRateLimitService;
import com.converge.v2.ingestion.InstagramIngestionAdapter;
import com.converge.v2.ingestion.R2MediaService;
import com.converge.v2.ingestion.YouTubeIngestionAdapter;
import com.converge.v2.repository.*;
import com.converge.v2.service.V2SyncWorkerService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

class V2SyncWorkerModeTest {
    private final V2SyncJobRepository jobs = mock(V2SyncJobRepository.class);
    private final V2DeliverableRepository deliverables = mock(V2DeliverableRepository.class);
    private V2SyncWorkerService worker;

    @BeforeEach
    void setUp() {
        worker = new V2SyncWorkerService(jobs, deliverables,
                mock(V2CreatorSocialAccountRepository.class), mock(V2CampaignRepository.class),
                mock(V2MetricSnapshotRepository.class), mock(YouTubeIngestionAdapter.class),
                mock(InstagramIngestionAdapter.class), mock(R2MediaService.class),
                mock(SharedRateLimitService.class));
        ReflectionTestUtils.setField(worker, "workerEnabled", false);
        ReflectionTestUtils.setField(worker, "instagramOnDemandEnabled", false);
    }

    @Test
    void disabledWorkerDoesNotPoll() {
        worker.pollAndProcess();
        verifyNoInteractions(jobs, deliverables);
    }

    @Test
    void onDemandModeProcessesOnlyRequestedJobsWithoutSchedulingAutomaticSyncs() {
        ReflectionTestUtils.setField(worker, "instagramOnDemandEnabled", true);
        worker.pollAndProcess();
        verify(jobs, never()).claimBatchSkipLocked(eq("YOUTUBE"), any(), anyInt(), anyInt());
        verify(jobs).claimBatchSkipLocked(eq("INSTAGRAM_OAUTH"), any(), eq(10), eq(10));
        verify(jobs).claimBatchSkipLocked(eq("INSTAGRAM_BD"), any(), eq(10), eq(10));
        verifyNoInteractions(deliverables);
    }

    @Test
    void fullWorkerStillSchedulesAndProcessesAutomaticJobs() {
        ReflectionTestUtils.setField(worker, "workerEnabled", true);
        worker.pollAndProcess();
        verify(deliverables).findByNextSyncAtBefore(any());
        verify(jobs).claimBatchSkipLocked(eq("INSTAGRAM_BD"), any(), eq(0), eq(10));
    }
}
