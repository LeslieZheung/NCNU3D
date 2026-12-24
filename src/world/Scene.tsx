// 3D 畫布：與動態島 UI 分離（UI 是一般 DOM，疊在畫布上方）。

import { Canvas } from '@react-three/fiber';
import * as THREE from 'three';
import { MAX_DPR } from '../lib/config';
import { Fauna } from './fauna';
import { AreaPads } from './AreaPads';
import { AtmosphereSystem } from './AtmosphereSystem';
import { Buildings } from './Buildings';
import { CameraRig } from './CameraRig';
import { CampusGate } from './CampusGate';
import { Clouds, FloatingIsland, Meteors, SkyDome, SkyLight, Stars, SunLight, TimeDriver } from './Atmosphere';
import { Island } from './Island';
import { Anniversary } from './Anniversary';
import { FacultyYard } from './FacultyYard';
import { Temple } from './Temple';
import { TempleVisit } from './TempleVisit';
import { Labels } from './Labels';
import { LibraryDome } from './LibraryDome';
import { CampusArt } from './CampusArt';
import { TeachCourt } from './TeachCourt';
import { HumCourt } from './HumCourt';
import { EduNorth } from './EduNorth';
import { GymFront } from './GymFront';
import { NcnuLetters } from './NcnuLetters';
import { Roads } from './Roads';
import { RockBase } from './RockBase';
import { Fireflies, Petals } from './Particles';
import { AdaptiveQuality, FpsProbe, FrameLimiter } from './Performance';
import { OVERVIEW_CAM } from './spots';
import { StreetLamps } from './StreetLamps';
import { Floodlights } from './Floodlights';
import { WutheringHeights } from './WutheringHeights';
import { Vehicles } from './Vehicles';
import { HiddenSpots } from './HiddenSpots';
import { CampusInn } from './CampusInn';
import { StudentTriangle } from './StudentTriangle';
import { StarPlaza } from './StarPlaza';
import { OutdoorCenter } from './OutdoorCenter';
import { RoadPaint } from './RoadPaint';
import { CoffeeHut } from './CoffeeHut';
import { LibMoto } from './LibMoto';
import { LibraryLots } from './LibraryLots';
import { Sheep } from './Sheep';
import { CampusDetails } from './CampusDetails';
import { LibraryFront } from './LibraryFront';
import { MgmtYard } from './MgmtYard';
import { MgmtGarage } from './MgmtGarage';
import { MgmtPath } from './MgmtPath';
import { SacGradYard } from './SacGradYard';
import { LibrarySunken } from './LibrarySunken';
import { SolarCarport } from './SolarCarport';
import { SportsLights } from './SportsLights';
import { BusStop, MotoBarrier, MotoGuardHouse, SacEntrance, SewageGate, TaomiSign } from './BusStop';
import { Courts } from './Courts';
import { SeismicLab } from './SeismicLab';
import { SlopeArt } from './SlopeArt';
import { AdminYard } from './AdminYard';
import { DormLane } from './DormLane';
import { IndigenousReserve } from './IndigenousReserve';
import { Trees } from './Trees';
import { Staged } from './Staged';

export function Scene() {
  return (
    <Canvas
      className="!absolute inset-0"
      role="img"
      aria-label="國立暨南國際大學校園的立體微縮浮空島模型，可拖曳旋轉、滾輪縮放；上方動態島可切換時段、天氣、季節與地標導覽"
      frameloop="never"
      dpr={[1, MAX_DPR]}
      shadows="percentage"
      gl={{ antialias: true, powerPreference: 'high-performance', toneMapping: THREE.NeutralToneMapping }}
      camera={{ fov: 38, near: 0.5, far: 4200, position: [OVERVIEW_CAM.x, OVERVIEW_CAM.y, OVERVIEW_CAM.z] }}
    >
      <FrameLimiter />
      <FpsProbe />
      <AdaptiveQuality />
      <TimeDriver />
      <SkyDome />
      <Stars />
      <Meteors />
      <AtmosphereSystem />
      <SkyLight />
      <FloatingIsland>
        {/* 一塊一塊蓋、邊蓋邊回報載入進度（見 Staged.tsx） */}
        <Staged>
        <SunLight />
        <Island />
        <AreaPads />
        <RockBase />
        <Roads />
        <RoadPaint />
        <Buildings />
        <LibraryDome />
        <CampusArt />
        <TeachCourt />
        <HumCourt />
        <EduNorth />
        <GymFront />
        <CampusGate />
        <HiddenSpots />
        <CampusInn />
        <IndigenousReserve />
        <StudentTriangle />
        <StarPlaza />
        <OutdoorCenter />
        <CoffeeHut />
        <LibMoto />
        <LibraryLots />
        <Sheep />
        <CampusDetails />
        <SportsLights />
        <BusStop />
        <SolarCarport />
        <LibrarySunken />
        <LibraryFront />
        <SewageGate />
        <SacEntrance />
        <MgmtYard />
        <MgmtGarage />
        <MgmtPath />
        <SacGradYard />
        <MotoGuardHouse />
        <MotoBarrier />
        <TaomiSign />
        <Courts />
        <Anniversary />
        <Temple /><FacultyYard /><TempleVisit />
        <SeismicLab />
        <SlopeArt />
        <DormLane />
        <AdminYard />
        <Trees />
        <StreetLamps />
        <Floodlights />
        <WutheringHeights />
        <NcnuLetters />
        <Fireflies />
        <Fauna />
        <Vehicles />
        <Labels />
        </Staged>
      </FloatingIsland>
      <Clouds />
      <Petals />
      <CameraRig />
    </Canvas>
  );
}
