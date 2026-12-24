; ModuleID = 'branches.c'
source_filename = "branches.c"
target datalayout = "e-m:e-p:32:32-p10:8:8-p20:8:8-i64:64-i128:128-f128:64-n32:64-S128-ni:1:10:20"
target triple = "wasm32-unknown-emscripten"

$__covrec_C75A9C6D3FEB6215u = comdat any

$__covrec_4D2957F45EDC634Bu = comdat any

@__profn_judge = private constant [5 x i8] c"judge"
@last_error = hidden global i32 0, align 4, !dbg !0
@__profn_branches.c_double_it = private constant [20 x i8] c"branches.c:double_it"
@__covrec_C75A9C6D3FEB6215u = linkonce_odr hidden constant <{ i64, i32, i64, i64, [214 x i8] }> <{ i64 -4081778119220174315, i32 214, i64 1103564073666427386, i64 -2346833048993268106, [214 x i8] c"\03\01\01\01\12\01\05\02\09\02\09\02\09F\0D\02\09\1E\09#\05\01\11\02\09\02\09F\15\02\09F\15\02\09\05\09\00\09\02\09\17\01\10\01\0B\02\10\03\01\00\01\01\01\06\00\0F \05\02\00\06\00\0F\05\00\10\01\83\80\80\80\08\0C\01\03\00\07F\00\0A\01\82\80\80\80\08F\01\02\042F\00\06\00\13 \0D\12\00\06\00\13\14\00\0E\00\13\0D\00\14\01\83\80\80\80\08\0D\01\03\00\10\1A\01\12\00\1B \11F\00\12\00\1B\11\00\1D\00 \11\00!\01\83\80\80\80\08\11\01\03\00\10F\01\09\00\17 \156\00\09\00\17\15\00\19\00\9A\80\80\80\08\15\00\1A\00*6\00-\002\04\05\02\14\00D?\00\17\00:\00\00B\00C \00B\00B\00C\01F\01\0F\00\10" }>, section "__llvm_covfun", comdat, align 8
@__covrec_4D2957F45EDC634Bu = linkonce_odr hidden constant <{ i64, i32, i64, i64, [9 x i8] }> <{ i64 5560071922040726347, i32 9, i64 24, i64 -2346833048993268106, [9 x i8] c"\01\01\00\01\01\0A\01\02\02" }>, section "__llvm_covfun", comdat, align 8
@__llvm_coverage_mapping = private constant { { i32, i32, i32, i32 }, [59 x i8] } { { i32, i32, i32, i32 } { i32 0, i32 59, i32 0, i32 6 }, [59 x i8] c"\028\00,/wyq/packages/engine/src/instrument/fixtures\0Abranches.c" }, section "__llvm_covmap", align 8
@llvm.used = appending global [3 x ptr] [ptr @__covrec_C75A9C6D3FEB6215u, ptr @__covrec_4D2957F45EDC634Bu, ptr @__llvm_coverage_mapping], section "llvm.metadata"

; Function Attrs: nounwind
define hidden double @judge(i32 noundef %count, double noundef %cost) #0 !dbg !23 {
entry:
  %retval = alloca double, align 8
  %count.addr = alloca i32, align 4
  %cost.addr = alloca double, align 8
  %amount = alloca i32, align 4
  %total = alloca double, align 8
  %cleanup.dest.slot = alloca i32, align 4
  %i = alloca i32, align 4
  store i32 %count, ptr %count.addr, align 4, !tbaa !35
    #dbg_declare(ptr %count.addr, !28, !DIExpression(), !36)
  store double %cost, ptr %cost.addr, align 8, !tbaa !37
    #dbg_declare(ptr %cost.addr, !29, !DIExpression(), !39)
  call void @llvm.instrprof.increment(ptr @__profn_judge, i64 1103564073666427386, i32 6, i32 0), !dbg !40
  call void @llvm.lifetime.start.p0(ptr %amount), !dbg !41
    #dbg_declare(ptr %amount, !30, !DIExpression(), !42)
  store i32 0, ptr %amount, align 4, !dbg !43, !tbaa !35
  call void @llvm.lifetime.start.p0(ptr %total), !dbg !44
    #dbg_declare(ptr %total, !32, !DIExpression(), !45)
  store double 0.000000e+00, ptr %total, align 8, !dbg !46, !tbaa !37
  %0 = load i32, ptr %count.addr, align 4, !dbg !47, !tbaa !35
  %cmp = icmp slt i32 %0, 0, !dbg !49
  br i1 %cmp, label %if.then, label %if.end, !dbg !50

if.then:                                          ; preds = %entry
  call void @llvm.instrprof.increment(ptr @__profn_judge, i64 1103564073666427386, i32 6, i32 1), !dbg !51
  br label %skipcount, !dbg !52

do.body:                                          ; No predecessors!
  call void @llvm.instrprof.increment(ptr @__profn_judge, i64 1103564073666427386, i32 6, i32 2), !dbg !51
  br label %skipcount, !dbg !52

skipcount:                                        ; preds = %do.body, %if.then
  store i32 7, ptr @last_error, align 4, !dbg !53, !tbaa !35
  store double -1.000000e+00, ptr %retval, align 8, !dbg !55
  store i32 1, ptr %cleanup.dest.slot, align 4
  br label %cleanup, !dbg !55

do.cond:                                          ; No predecessors!
  br label %do.end, !dbg !56

do.end:                                           ; preds = %do.cond
  br label %if.end, !dbg !56

if.end:                                           ; preds = %do.end, %entry
  %1 = load i32, ptr %count.addr, align 4, !dbg !57, !tbaa !35
  %cmp1 = icmp sgt i32 %1, 5, !dbg !59
  br i1 %cmp1, label %if.then2, label %if.end3, !dbg !60

if.then2:                                         ; preds = %if.end
  call void @llvm.instrprof.increment(ptr @__profn_judge, i64 1103564073666427386, i32 6, i32 3), !dbg !61
  store i32 1, ptr %amount, align 4, !dbg !62, !tbaa !35
  br label %if.end3, !dbg !63

if.end3:                                          ; preds = %if.then2, %if.end
  call void @llvm.lifetime.start.p0(ptr %i), !dbg !64
    #dbg_declare(ptr %i, !33, !DIExpression(), !65)
  store i32 0, ptr %i, align 4, !dbg !66, !tbaa !35
  br label %for.cond, !dbg !64

for.cond:                                         ; preds = %for.inc, %if.end3
  %2 = load i32, ptr %i, align 4, !dbg !67, !tbaa !35
  %3 = load i32, ptr %count.addr, align 4, !dbg !69, !tbaa !35
  %cmp4 = icmp slt i32 %2, %3, !dbg !70
  br i1 %cmp4, label %for.body, label %for.cond.cleanup, !dbg !71

for.cond.cleanup:                                 ; preds = %for.cond
  store i32 4, ptr %cleanup.dest.slot, align 4
  call void @llvm.lifetime.end.p0(ptr %i), !dbg !72
  br label %for.end

for.body:                                         ; preds = %for.cond
  call void @llvm.instrprof.increment(ptr @__profn_judge, i64 1103564073666427386, i32 6, i32 4), !dbg !73
  %4 = load double, ptr %cost.addr, align 8, !dbg !74, !tbaa !37
  %5 = load double, ptr %total, align 8, !dbg !75, !tbaa !37
  %add = fadd double %5, %4, !dbg !76
  store double %add, ptr %total, align 8, !dbg !77, !tbaa !37
  br label %for.inc, !dbg !78

for.inc:                                          ; preds = %for.body
  %6 = load i32, ptr %i, align 4, !dbg !79, !tbaa !35
  %inc = add nsw i32 %6, 1, !dbg !80
  store i32 %inc, ptr %i, align 4, !dbg !81, !tbaa !35
  br label %for.cond, !dbg !72, !llvm.loop !82

for.end:                                          ; preds = %for.cond.cleanup
  %7 = load i32, ptr %amount, align 4, !dbg !86, !tbaa !35
  %cmp5 = icmp eq i32 %7, 1, !dbg !87
  br i1 %cmp5, label %cond.true, label %cond.false, !dbg !88

cond.true:                                        ; preds = %for.end
  call void @llvm.instrprof.increment(ptr @__profn_judge, i64 1103564073666427386, i32 6, i32 5), !dbg !40
  %8 = load i32, ptr %count.addr, align 4, !dbg !89, !tbaa !35
  %call = call i32 @double_it(i32 noundef %8), !dbg !90
  %conv = sitofp i32 %call to double, !dbg !90
  br label %cond.end, !dbg !86

cond.false:                                       ; preds = %for.end
  %9 = load double, ptr %total, align 8, !dbg !91, !tbaa !37
  br label %cond.end, !dbg !86

cond.end:                                         ; preds = %cond.false, %cond.true
  %cond = phi double [ %conv, %cond.true ], [ %9, %cond.false ], !dbg !92
  store double %cond, ptr %retval, align 8, !dbg !93
  store i32 1, ptr %cleanup.dest.slot, align 4
  br label %cleanup, !dbg !93

cleanup:                                          ; preds = %cond.end, %skipcount
  call void @llvm.lifetime.end.p0(ptr %total), !dbg !94
  call void @llvm.lifetime.end.p0(ptr %amount), !dbg !94
  %10 = load double, ptr %retval, align 8, !dbg !95
  ret double %10, !dbg !96
}

; Function Attrs: nounwind
declare void @llvm.instrprof.increment(ptr, i64, i32, i32) #1

; Function Attrs: nocallback nofree nosync nounwind willreturn memory(argmem: readwrite)
declare void @llvm.lifetime.start.p0(ptr captures(none)) #2

; Function Attrs: nocallback nofree nosync nounwind willreturn memory(argmem: readwrite)
declare void @llvm.lifetime.end.p0(ptr captures(none)) #2

; Function Attrs: nounwind
define internal i32 @double_it(i32 noundef %value) #0 !dbg !97 {
entry:
  %value.addr = alloca i32, align 4
  store i32 %value, ptr %value.addr, align 4, !tbaa !35
    #dbg_declare(ptr %value.addr, !101, !DIExpression(), !102)
  call void @llvm.instrprof.increment(ptr @__profn_branches.c_double_it, i64 24, i32 1, i32 0), !dbg !103
  %0 = load i32, ptr %value.addr, align 4, !dbg !104, !tbaa !35
  %mul = mul nsw i32 %0, 2, !dbg !105
  ret i32 %mul, !dbg !106
}

attributes #0 = { nounwind "no-trapping-math"="true" "stack-protector-buffer-size"="8" "target-cpu"="generic" "target-features"="+bulk-memory,+bulk-memory-opt,+call-indirect-overlong,+exception-handling,+multivalue,+mutable-globals,+nontrapping-fptoint,+reference-types,+sign-ext" }
attributes #1 = { nounwind }
attributes #2 = { nocallback nofree nosync nounwind willreturn memory(argmem: readwrite) }

!llvm.dbg.cu = !{!2}
!llvm.module.flags = !{!12, !13, !14, !15, !16}
!llvm.ident = !{!17}
!llvm.errno.tbaa = !{!18}

!0 = !DIGlobalVariableExpression(var: !1, expr: !DIExpression())
!1 = distinct !DIGlobalVariable(name: "last_error", scope: !2, file: !3, line: 6, type: !11, isLocal: false, isDefinition: true)
!2 = distinct !DICompileUnit(language: DW_LANG_C11, file: !3, producer: "clang version 24.0.0git (https://github.com/llvm/llvm-project 57e4f60633e86b57c995d8415ee79b26f9f30c7c)", isOptimized: true, runtimeVersion: 0, emissionKind: FullDebug, enums: !4, globals: !10, splitDebugInlining: false, nameTableKind: None)
!3 = !DIFile(filename: "branches.c", directory: "/wyq/packages/engine/src/instrument/fixtures")
!4 = !{!5}
!5 = !DICompositeType(tag: DW_TAG_enumeration_type, file: !3, line: 4, baseType: !6, size: 32, elements: !7)
!6 = !DIBasicType(name: "unsigned int", size: 32, encoding: DW_ATE_unsigned)
!7 = !{!8, !9}
!8 = !DIEnumerator(name: "FEW", value: 0)
!9 = !DIEnumerator(name: "MANY", value: 1)
!10 = !{!0}
!11 = !DIBasicType(name: "int", size: 32, encoding: DW_ATE_signed)
!12 = !{i32 2, !"EnableValueProfiling", i32 0}
!13 = !{i32 7, !"Dwarf Version", i32 4}
!14 = !{i32 2, !"Debug Info Version", i32 3}
!15 = !{i32 1, !"exception-model", !"wasm"}
!16 = !{i32 2, !"debugger-tuning", !"gdb"}
!17 = !{!"clang version 24.0.0git (https://github.com/llvm/llvm-project 57e4f60633e86b57c995d8415ee79b26f9f30c7c)"}
!18 = !{!19, !20, i64 0}
!19 = !{!"__libc_errno", !20, i64 0}
!20 = !{!"int", !21, i64 0}
!21 = !{!"omnipotent char", !22, i64 0}
!22 = !{!"Simple C/C++ TBAA"}
!23 = distinct !DISubprogram(name: "judge", scope: !3, file: !3, line: 15, type: !24, scopeLine: 16, flags: DIFlagPrototyped | DIFlagAllCallsDescribed, spFlags: DISPFlagDefinition | DISPFlagOptimized, unit: !2, retainedNodes: !27, keyInstructions: true)
!24 = !DISubroutineType(types: !25)
!25 = !{!26, !11, !26}
!26 = !DIBasicType(name: "double", size: 64, encoding: DW_ATE_float)
!27 = !{!28, !29, !30, !32, !33}
!28 = !DILocalVariable(name: "count", arg: 1, scope: !23, file: !3, line: 15, type: !11)
!29 = !DILocalVariable(name: "cost", arg: 2, scope: !23, file: !3, line: 15, type: !26)
!30 = !DILocalVariable(name: "amount", scope: !23, file: !3, line: 17, type: !31)
!31 = !DIDerivedType(tag: DW_TAG_typedef, name: "Amount", file: !3, line: 4, baseType: !5)
!32 = !DILocalVariable(name: "total", scope: !23, file: !3, line: 18, type: !26)
!33 = !DILocalVariable(name: "i", scope: !34, file: !3, line: 24, type: !11)
!34 = distinct !DILexicalBlock(scope: !23, file: !3, line: 24, column: 2)
!35 = !{!20, !20, i64 0}
!36 = !DILocation(line: 15, column: 11, scope: !23)
!37 = !{!38, !38, i64 0}
!38 = !{!"double", !21, i64 0}
!39 = !DILocation(line: 15, column: 25, scope: !23)
!40 = !DILocation(line: 0, scope: !23)
!41 = !DILocation(line: 17, column: 2, scope: !23)
!42 = !DILocation(line: 17, column: 10, scope: !23)
!43 = !DILocation(line: 17, column: 10, scope: !23, atomGroup: 1, atomRank: 1)
!44 = !DILocation(line: 18, column: 2, scope: !23)
!45 = !DILocation(line: 18, column: 10, scope: !23)
!46 = !DILocation(line: 18, column: 10, scope: !23, atomGroup: 2, atomRank: 1)
!47 = !DILocation(line: 20, column: 6, scope: !48)
!48 = distinct !DILexicalBlock(scope: !23, file: !3, line: 20, column: 6)
!49 = !DILocation(line: 20, column: 12, scope: !48, atomGroup: 3, atomRank: 2)
!50 = !DILocation(line: 20, column: 12, scope: !48, atomGroup: 3, atomRank: 1)
!51 = !DILocation(line: 0, scope: !48)
!52 = !DILocation(line: 21, column: 3, scope: !48)
!53 = !DILocation(line: 21, column: 3, scope: !54, atomGroup: 4, atomRank: 1)
!54 = distinct !DILexicalBlock(scope: !48, file: !3, line: 21, column: 3)
!55 = !DILocation(line: 21, column: 3, scope: !54, atomGroup: 5, atomRank: 1)
!56 = !DILocation(line: 21, column: 3, scope: !54)
!57 = !DILocation(line: 22, column: 6, scope: !58)
!58 = distinct !DILexicalBlock(scope: !23, file: !3, line: 22, column: 6)
!59 = !DILocation(line: 22, column: 12, scope: !58, atomGroup: 6, atomRank: 2)
!60 = !DILocation(line: 22, column: 12, scope: !58, atomGroup: 6, atomRank: 1)
!61 = !DILocation(line: 0, scope: !58)
!62 = !DILocation(line: 23, column: 10, scope: !58, atomGroup: 7, atomRank: 1)
!63 = !DILocation(line: 23, column: 3, scope: !58)
!64 = !DILocation(line: 24, column: 7, scope: !34)
!65 = !DILocation(line: 24, column: 11, scope: !34)
!66 = !DILocation(line: 24, column: 11, scope: !34, atomGroup: 8, atomRank: 1)
!67 = !DILocation(line: 24, column: 18, scope: !68)
!68 = distinct !DILexicalBlock(scope: !34, file: !3, line: 24, column: 2)
!69 = !DILocation(line: 24, column: 22, scope: !68)
!70 = !DILocation(line: 24, column: 20, scope: !68, atomGroup: 9, atomRank: 1)
!71 = !DILocation(line: 24, column: 2, scope: !34, atomGroup: 10, atomRank: 1)
!72 = !DILocation(line: 24, column: 2, scope: !68)
!73 = !DILocation(line: 0, scope: !68)
!74 = !DILocation(line: 25, column: 12, scope: !68)
!75 = !DILocation(line: 25, column: 9, scope: !68)
!76 = !DILocation(line: 25, column: 9, scope: !68, atomGroup: 11, atomRank: 2)
!77 = !DILocation(line: 25, column: 9, scope: !68, atomGroup: 11, atomRank: 1)
!78 = !DILocation(line: 25, column: 3, scope: !68, atomGroup: 13, atomRank: 1)
!79 = !DILocation(line: 24, column: 30, scope: !68)
!80 = !DILocation(line: 24, column: 30, scope: !68, atomGroup: 12, atomRank: 2)
!81 = !DILocation(line: 24, column: 30, scope: !68, atomGroup: 12, atomRank: 1)
!82 = distinct !{!82, !83, !84, !85}
!83 = !DILocation(line: 24, column: 2, scope: !34)
!84 = !DILocation(line: 25, column: 12, scope: !34)
!85 = !{!"llvm.loop.mustprogress"}
!86 = !DILocation(line: 26, column: 9, scope: !23)
!87 = !DILocation(line: 26, column: 16, scope: !23, atomGroup: 15, atomRank: 2)
!88 = !DILocation(line: 26, column: 9, scope: !23, atomGroup: 15, atomRank: 1)
!89 = !DILocation(line: 26, column: 36, scope: !23)
!90 = !DILocation(line: 26, column: 26, scope: !23)
!91 = !DILocation(line: 26, column: 45, scope: !23)
!92 = !DILocation(line: 26, column: 9, scope: !23, atomGroup: 14, atomRank: 2)
!93 = !DILocation(line: 26, column: 2, scope: !23, atomGroup: 14, atomRank: 1)
!94 = !DILocation(line: 27, column: 1, scope: !23)
!95 = !DILocation(line: 27, column: 1, scope: !23, atomGroup: 16, atomRank: 2)
!96 = !DILocation(line: 27, column: 1, scope: !23, atomGroup: 16, atomRank: 1)
!97 = distinct !DISubprogram(name: "double_it", scope: !3, file: !3, line: 9, type: !98, scopeLine: 10, flags: DIFlagPrototyped | DIFlagAllCallsDescribed, spFlags: DISPFlagLocalToUnit | DISPFlagDefinition | DISPFlagOptimized, unit: !2, retainedNodes: !100, keyInstructions: true)
!98 = !DISubroutineType(types: !99)
!99 = !{!11, !11}
!100 = !{!101}
!101 = !DILocalVariable(name: "value", arg: 1, scope: !97, file: !3, line: 9, type: !11)
!102 = !DILocation(line: 9, column: 15, scope: !97)
!103 = !DILocation(line: 0, scope: !97)
!104 = !DILocation(line: 11, column: 9, scope: !97)
!105 = !DILocation(line: 11, column: 15, scope: !97, atomGroup: 1, atomRank: 2)
!106 = !DILocation(line: 11, column: 2, scope: !97, atomGroup: 1, atomRank: 1)
