package com.quickbite.search.repository;

import com.quickbite.search.entity.SearchHistory;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.UUID;

@Repository
public interface SearchHistoryRepository extends JpaRepository<SearchHistory, UUID> {

    @Query("SELECT s.query FROM SearchHistory s WHERE s.user.id = :userId GROUP BY s.query ORDER BY MAX(s.searchedAt) DESC")
    List<String> findRecentQueries(@Param("userId") UUID userId, Pageable pageable);

    void deleteByUserId(UUID userId);
}
